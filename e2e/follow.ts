// Runs in the page beside the app. A chip or a card is one object: at any moment it lies in exactly one place, and it never jumps.
// This looks at all of them in every frame and writes down whenever that isn't so.
type Where = 'hand' | 'front' | 'bet' | 'heap' | 'mine' | 'theirs' | 'air'
interface Spot {
  x: number
  y: number
}
interface Chip extends Spot {
  colour: string
  where: Where
}
interface CardSample extends Spot {
  sampledAt: number
  timeline: number
  hand: number | null
  place: string
  face: string
}
interface Card extends CardSample {
  mine: boolean
  element: HTMLElement
  faceElement: Element
}
interface CardJump {
  id: string
  act: string
  px: number
  wallMs: number
  animationMs: number
  from: CardSample
  to: CardSample
  sameCard: boolean
  sameFace: boolean
  animations: unknown[]
}
interface FrameSample {
  wallMs: number
  animationMs: number
  ms: number
  faults: string[]
}
interface CardFrame {
  wallMs: number
  animationMs: number
  eligible: boolean
  previous: number
  current: number
  common: number
  moving: number
  farthest?: { id: string; from: Spot; to: Spot; px: number }
}
interface Table {
  me: string
  players: { has: number[] }[]
  hand?: {
    no: number
    pot: number[]
    seats: { id: string; folded?: boolean }[]
    over?: { still?: boolean }
  }
}
declare global {
  interface Window {
    table?: Table // what the page shows right now (e2e/things.spec.ts puts it there)
    follower: {
      wrong(): string[]
      begin(act: string): void
      ways(): Where[][] // where each chip has been since the act began, if it moved
      nextFrame(): Promise<FrameSample>
      movingCardSamples(): number
      cardFrames(): CardFrame[]
      cardJumps(): CardJump[]
      cardJumpLimit(ms: number): number
      frameGap(wallMs: number, animationMs: number): number
    }
  }
}

// The function is sent to the page by itself, so everything it uses is inside it.
export function follow(recordCardFrames: boolean | void = false) {
  const COLOURS = ['k', 'r', 'w']
  const NOT_ON_THE_TABLE = '.ghost, .tag'
  const PAUSE = 200 // ms without a frame, and anything may have happened in between

  const wrong = new Map<string, string>()
  const ways = new Map<string, Where[]>()
  let act = 'the start'
  let lastWall: number | null = null
  let lastAnimation: number | null = null
  let nextFrame:
    { resolve: (sample: FrameSample) => void; faults: string[] } | undefined
  let chips = new Map<string, Chip>()
  let cards = new Map<string, Card>()
  let movingCardSamples = 0
  const cardFrames: CardFrame[] = []
  const cardJumps: CardJump[] = []
  let myHand = 0
  type Pointer = Spot & { id: number }
  let pointer: Pointer | null = null
  let oldPointer: Pointer | null = null
  const remember = (e: PointerEvent) => {
    if (e.isPrimary) pointer = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  addEventListener('pointerdown', remember, true)
  addEventListener(
    'pointermove',
    e => {
      if (pointer?.id === e.pointerId) remember(e)
    },
    true
  )
  for (const type of ['pointerup', 'pointercancel'] as const)
    addEventListener(
      type,
      e => {
        if (pointer?.id === e.pointerId) pointer = null
      },
      true
    )

  const fault = (what: string) => {
    nextFrame?.faults.push(what)
    if (!wrong.has(what)) wrong.set(what, act)
  }
  const all = (selector: string) => [
    ...document.querySelectorAll<HTMLElement>(selector)
  ]
  const middle = (e: Element): Spot => {
    const r = e.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const distance = (a: Spot, b: Spot) =>
    Math.round(Math.hypot(a.x - b.x, a.y - b.y))

  function hidden(e: Element | null): boolean {
    if (!e || e.id === 'app' || e.id === 'air') return false
    const { opacity, visibility } = getComputedStyle(e)
    return (
      Number(opacity) === 0 ||
      visibility === 'hidden' ||
      hidden(e.parentElement)
    )
  }

  function whereIs(chip: Element): Where {
    if (chip.closest('.hold')) return 'hand'
    if (chip.closest('.fore')) return 'front'
    if (chip.closest('[data-side]')) return 'bet'
    if (chip.closest('.heap')) return 'heap'
    return chip.closest('.me') ? 'mine' : 'theirs'
  }

  function seeChips() {
    const seen = new Map<string, Chip>()
    const see = (id: string, chip: HTMLElement, where: Where) => {
      const other = seen.get(id)
      const colour = chip.dataset.c!
      if (other)
        fault(`a ${colour} chip is in two places: ${other.where} and ${where}`)
      seen.set(id, { ...middle(chip.firstElementChild!), colour, where })
    }
    for (const chip of all('g.c[data-id]'))
      if (!chip.closest(NOT_ON_THE_TABLE) && !hidden(chip))
        see(chip.dataset.id!, chip, whereIs(chip))
    for (const flight of all('[data-fly]'))
      see(flight.dataset.fly!, flight.querySelector<HTMLElement>('g.c')!, 'air')
    return seen
  }

  // What's drawn adds up to what everybody has and what's in the middle, whatever the moment.
  function count() {
    const { hand, players } = window.table ?? {}
    if (!hand || !players) return
    const drawn = COLOURS.map(
      colour =>
        all(
          `#app g.c[data-id][data-c=${colour}], .hold g.c[data-c=${colour}]`
        ).filter(chip => !chip.closest(NOT_ON_THE_TABLE)).length
    )
    const given = hand.over && !hand.over.still
    const there = COLOURS.map((_, i) =>
      players.reduce((sum, p) => sum + p.has[i], given ? 0 : hand.pot[i])
    )
    if (String(drawn) !== String(there))
      fault(`chips drawn: ${String(drawn)}, there are ${String(there)}`)
  }

  function compareChips(now: Map<string, Chip>, ms: number) {
    for (const [id, a] of chips) {
      const b = now.get(id)
      if (!b) {
        fault(`a ${a.colour} chip is gone: ${a.where}`)
        continue
      }
      const carried = a.where === 'hand' || b.where === 'hand'
      // A hand can move across the table between two frames. While both observations
      // are in that same moving hand, follow the chip relative to its pointer.
      const from =
        a.where === 'hand' &&
        b.where === 'hand' &&
        pointer &&
        oldPointer &&
        pointer.id === oldPointer.id
          ? {
              x: a.x + pointer.x - oldPointer.x,
              y: a.y + pointer.y - oldPointer.y
            }
          : a
      const px = distance(from, b)
      if (px > 60 + ms * 5 + (carried ? 400 : 0))
        fault(`a ${a.colour} chip jumped ${px} px: ${a.where} to ${b.where}`)
    }
    for (const [id, b] of now)
      if (!chips.has(id))
        fault(`a ${b.colour} chip came from nowhere: ${b.where}`)
  }

  function seeCards() {
    const seen = new Map<string, Card>()
    for (const place of all('.cards li[data-k]:not(.gap, .hole)')) {
      const shown = [...place.children].some(
        e => e.matches('.card') && !hidden(e)
      )
      if (!shown) continue
      const card = place.dataset.k!
      const person = place.closest<HTMLElement>('.rival, .me')!
      // A face is one card. A back is only known by whose it is.
      const id = card.startsWith('c') ? card : `${person.dataset.k} ${card}`
      if (seen.has(id)) fault(`card ${id} is in two places`)
      const mine = person.matches('.me')
      const faceElement = place.firstElementChild!
      const point = middle(faceElement)
      const sampledAt = performance.now()
      seen.set(id, {
        ...point,
        mine,
        sampledAt,
        timeline: Number(document.timeline.currentTime ?? sampledAt),
        hand: window.table?.hand?.no ?? null,
        place: place.parentElement!.className,
        face: faceElement.getAttribute('class') ?? '',
        element: place,
        faceElement
      })
    }
    return seen
  }

  function handImIn() {
    const { hand, me } = window.table ?? {}
    const seat = hand?.seats.find(s => s.id === me)
    return hand && !hand.over && seat && !seat.folded ? hand.no : 0
  }

  const cardJumpLimit = (ms: number) => 70 + ms * 9
  const frameGap = (wallMs: number, animationMs: number) =>
    Math.max(wallMs, animationMs)

  function cardSample(card: Card): CardSample {
    const { x, y, sampledAt, timeline, hand, place, face } = card
    return { x, y, sampledAt, timeline, hand, place, face }
  }

  function recordCardJump(
    id: string,
    a: Card,
    b: Card,
    px: number,
    wallMs: number,
    animationMs: number
  ) {
    // Capture the actual tracks only when the distance check fails.
    // The prior sample's element may already be disconnected or its flight may be over.
    const animations = [
      ...new Set([a.element, a.faceElement, b.element, b.faceElement])
    ].flatMap(element =>
      element.getAnimations().map(animation => ({
        target:
          element === b.element
            ? 'card'
            : element === b.faceElement
              ? 'face'
              : 'previous element',
        connected: element.isConnected,
        time: animation.currentTime,
        state: animation.playState,
        timing: animation.effect?.getComputedTiming(),
        frames: (animation.effect as KeyframeEffect | null)?.getKeyframes?.()
      }))
    )
    cardJumps.push({
      id,
      act,
      px,
      wallMs,
      animationMs,
      from: cardSample(a),
      to: cardSample(b),
      sameCard: a.element === b.element,
      sameFace: a.faceElement === b.faceElement,
      animations
    })
  }

  function compareCards(
    now: Map<string, Card>,
    wallMs: number,
    animationMs: number,
    stillIn: boolean
  ) {
    for (const [id, a] of cards) {
      const b = now.get(id)
      if (!b && a.mine && stillIn) fault(`my card ${id} is gone`)
      if (b) {
        const px = distance(a, b)
        if (px > 0) movingCardSamples++
        if (px > cardJumpLimit(frameGap(wallMs, animationMs))) {
          const what = `card ${id} jumped ${px} px`
          if (!wrong.has(what))
            recordCardJump(id, a, b, px, wallMs, animationMs)
          fault(what)
        }
      }
    }
  }

  function look() {
    const wall = performance.now()
    const nowChips = seeChips()
    const nowCards = seeCards()
    const hand = handImIn()
    count()
    // Another frame callback can run late. The geometry can have advanced on
    // the animation timeline or on the compositor's later wall clock.
    const animation = Number(document.timeline.currentTime ?? wall)
    const wallMs = lastWall === null ? PAUSE : wall - lastWall
    const animationMs =
      lastAnimation === null ? PAUSE : animation - lastAnimation
    const ms = frameGap(wallMs, animationMs)
    if (recordCardFrames && (cards.size || nowCards.size)) {
      const frame: CardFrame = {
        wallMs,
        animationMs,
        eligible: ms < PAUSE,
        previous: cards.size,
        current: nowCards.size,
        common: 0,
        moving: 0
      }
      for (const [id, from] of cards) {
        const to = nowCards.get(id)
        if (!to) continue
        frame.common++
        const px = distance(from, to)
        if (px > 0) frame.moving++
        if (!frame.farthest || px > frame.farthest.px)
          frame.farthest = { id, from, to, px }
      }
      cardFrames.push(frame)
    }
    if (ms < PAUSE) {
      compareChips(nowChips, ms)
      compareCards(nowCards, wallMs, animationMs, hand > 0 && hand === myHand)
    }
    for (const [id, { where }] of nowChips) {
      const way = ways.get(id) ?? []
      if (way.at(-1) !== where) ways.set(id, [...way, where])
    }
    lastWall = wall
    lastAnimation = animation
    chips = nowChips
    cards = nowCards
    myHand = hand
    oldPointer = pointer
    const sampled = nextFrame
    nextFrame = undefined
    sampled?.resolve({ wallMs, animationMs, ms, faults: sampled.faults })
    requestAnimationFrame(look)
  }

  window.follower = {
    wrong: () => [...wrong].map(([what, during]) => `${during}: ${what}`),
    begin(name) {
      act = name
      ways.clear()
      for (const [id, { where }] of chips) ways.set(id, [where])
    },
    ways: () => [...ways.values()].filter(way => way.length > 1),
    movingCardSamples: () => movingCardSamples,
    cardFrames: () => cardFrames,
    cardJumps: () => cardJumps,
    cardJumpLimit,
    frameGap,
    nextFrame: () =>
      new Promise(resolve => {
        nextFrame = { resolve, faults: [] }
      })
  }
  requestAnimationFrame(look)
}
