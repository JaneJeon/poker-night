// Your hand at the table: a finger or a mouse goes down, moves and comes up, and things are taken, carried and put down.
import type { Layout } from '../layout/layout.ts'
import type { Point } from '../layout/spot.ts'
import { placeUnder } from '../layout/under.ts'
import type { PlayedTable } from '../state/play.ts'
import { act, type Say } from '../talk/talk.ts'
import { letGo, stackFromTop, take, takeBack } from '../things/hand.ts'
import { chipsIn, KINDS } from '../things/thing.ts'
import { dropCard, dropChips, tapCard } from './drop.ts'
import { heldAt, type Hand } from '../state/grip.ts'
import { chipsPointedAt } from './pointed.ts'
import { targetAt } from './target.ts'

export interface Pointer extends Point {
  id: number
  by: 'finger' | 'mouse'
}
export interface Touch {
  /** Whether there was something to take hold of. */
  down: (p: Pointer) => boolean
  move: (p: Pointer) => void
  up: (p: Pointer) => void
  /** The browser took the pointer away. */
  cancel: (id: number) => void
}
export interface Hands {
  table: PlayedTable
  layout: () => Layout
  say: (say: Say) => void
}

/** While a finger stays on a stack, one more chip joins, and then another. */
const FIRST = 330
const EACH = 130
/** At the number that's owed it waits a little longer, so that it's easy to stop there. */
const AT_OWED = 700
const COMES_UP = 110
const GOES_BACK = 260
const MOUSE_WOBBLES = 5

export function createTouch({ table, layout, say }: Hands): Touch {
  const { store } = table
  let gathering: ReturnType<typeof setTimeout> | undefined
  const here = { table, layout, say }

  function down(p: Pointer) {
    const s = store.getState()
    if (s.hand || s.said || !s.table) return false
    const grip = targetAt(s, layout(), p)
    store.setState({ why: null })
    if (!grip) return false
    const at = { x: p.x, y: p.y }
    const hand: Hand = {
      pointer: p.id,
      by: p.by,
      grip,
      start: at,
      at,
      moved: false
    }
    store.setState({ hand })
    if (grip.is === 'chips' && p.by === 'finger') gather(1)
    return true
  }

  /** One more chip comes up into your fingers, and if they stay there the next one follows. */
  function gather(n: number) {
    const { hand, things, table: said } = store.getState()
    if (hand?.grip.is !== 'chips' || hand.moved) return
    const { kind, stack } = hand.grip
    const [top] = stackFromTop(things, said!.me!, kind, stack)
    if (!top) return
    table.move(take(things, [top]), COMES_UP)
    const pause = n === owed(kind) ? AT_OWED : n === 1 ? FIRST : EACH
    gathering = setTimeout(() => gather(n + 1), pause)
  }
  const owed = (kind: (typeof KINDS)[number]) =>
    store.getState().table?.pay?.c?.[KINDS.indexOf(kind)]

  function move(p: Pointer) {
    const s = store.getState()
    if (!s.hand) return p.by === 'mouse' ? point(p) : undefined
    if (s.hand.pointer !== p.id) return
    const hand = { ...s.hand, at: { x: p.x, y: p.y } }
    if (s.hand.moved) return store.setState({ hand, over: over(hand) })
    const far = Math.hypot(p.x - hand.start.x, p.y - hand.start.y)
    const wobble =
      hand.by === 'mouse' ? MOUSE_WOBBLES : layout().mine.stacks.size / 4
    if (far < wobble) return
    clearTimeout(gathering)
    store.setState({ hand: { ...hand, moved: true } })
    lift(hand)
  }
  const over = (hand: Hand) =>
    hand.grip.is === 'chips' || hand.grip.is === 'cloth'
      ? placeUnder(layout(), heldAt(hand))
      : null
  /** What a mouse takes, and what lies on the cloth, leaves its place when it's first moved. */
  function lift({ grip, by }: Hand) {
    const { things, table: said, pointed } = store.getState()
    if (grip.is === 'cloth')
      table.move(take(things, chipsIn(things, 'cloth')), 0)
    if (grip.is !== 'chips' || by === 'finger') return
    const stack = stackFromTop(things, said!.me!, grip.kind, grip.stack)
    const chips = stack.slice(0, pointed?.n ?? 1)
    table.move(take(things, chips), 0, { pointed: null })
  }

  /** A mouse that isn't holding anything parts the stack it points into. */
  function point(p: Pointer) {
    const s = store.getState()
    const grip = targetAt(s, layout(), p)
    if (grip?.is !== 'chips') {
      if (s.pointed) store.setState({ pointed: null })
      return
    }
    const { kind, stack } = grip
    const high = stackFromTop(s.things, s.table!.me!, kind, stack).length
    const same = s.pointed?.kind === kind && s.pointed.stack === stack
    const before = same ? s.pointed!.n : null
    const n = chipsPointedAt(p.y, high, layout().mine.stacks, before)
    if (n !== before)
      store.setState({ pointed: { kind, stack, n, from: high - n } })
  }

  function up(p: Pointer) {
    const { hand, things, table: said } = store.getState()
    if (hand?.pointer !== p.id) return
    clearTimeout(gathering)
    const { grip } = hand
    if (grip.is === 'card') return hand.moved ? dropCard(here) : tapCard(here)
    if (grip.is === 'hand') {
      const high = layout().mine.open.size
      if (hand.start.y - hand.at.y > high) say(act(said!, { k: 'fold' }))
      return table.move(things, GOES_BACK, { hand: null, over: null }, grip.ids)
    }
    if (grip.is === 'deck') {
      say({ t: 'deal', v: said!.v })
      return table.move(things, GOES_BACK, { hand: null, over: null }, [
        grip.id
      ])
    }
    if (hand.moved) return dropChips(here)
    tapChips(hand)
  }
  /** Let go without having moved: what you hold goes onto the cloth, and a chip on the cloth comes back. */
  function tapChips({ grip, by }: Hand) {
    const { things, table: said, pointed } = store.getState()
    const me = said!.me!
    if (grip.is === 'cloth')
      return table.move(takeBack(things, me, grip.kind), GOES_BACK, {
        hand: null,
        over: null
      })
    if (grip.is === 'chips' && by === 'mouse') {
      const stack = stackFromTop(things, me, grip.kind, grip.stack)
      const chips = stack.slice(0, pointed?.n ?? 1)
      table.move(take(things, chips), 0, { pointed: null })
    }
    dropChips(here, said!.options ? 'cloth' : `stacks:${me}`)
  }

  function cancel(id: number) {
    const { hand, things, table: said } = store.getState()
    if (hand?.pointer !== id) return
    clearTimeout(gathering)
    const { grip } = hand
    const cards = grip.is === 'hand' ? grip.ids : 'id' in grip ? [grip.id] : []
    table.move(
      letGo(things, said!.me!),
      GOES_BACK,
      { hand: null, over: null },
      cards
    )
  }
  return { down, move, up, cancel }
}
