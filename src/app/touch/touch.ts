// Your hand at the table: a finger or a mouse goes down, moves and comes up, and things are taken, carried and put down.
import type { Layout } from '../layout/layout.ts'
import type { Point } from '../layout/spot.ts'
import type { PlayedTable } from '../state/play.ts'
import { act, type Say } from '../talk/talk.ts'
import { letGo, stackFromTop, take, takeBack } from '../things/hand.ts'
import { chipsIn } from '../things/thing.ts'
import { dropCard, dropChips, dropDeck, returnChips, tapCard } from './drop.ts'
import { bendPeek, finishPeek } from '../state/peek.ts'
import { gripClicks } from '../sound/knocks.ts'
import { aboveFinger, type Hand } from '../state/grip.ts'
import { carriedTo, observedTarget } from '../state/target.ts'
import { chipsPointedAt } from './pointed.ts'
import { readGrip } from './read-grip.ts'
import { targetAt } from './target.ts'
import { collect } from './winnings.ts'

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
  /** The mouse is no longer pointing at the cloth. */
  clearHover: () => void
  /** The displayed table or screen has changed beneath the hand. */
  redraw: () => void
  watch: () => () => void
}
export interface Hands {
  table: PlayedTable
  layout: () => Layout
  say: (say: Say) => void
}

const COMES_UP = 110
const GOES_BACK = 260
const MOUSE_WOBBLES = 5

export function createTouch({ table, layout, say }: Hands): Touch {
  const { store } = table
  /** Where the finger has been since it went down on a stack. */
  let path: Point[] = []
  let mouse: Pointer | null = null
  const here = { table, layout, say }
  const hearGrip = gripClicks()

  function down(p: Pointer) {
    const s = store.getState()
    if (s.hand || s.said || s.released || !s.table) return false
    const grip = targetAt(s, layout(), p, p.by === 'mouse')
    mouse = p.by === 'mouse' ? p : null
    store.setState({ why: null })
    if (!grip) {
      clearHover()
      return false
    }
    if (p.by === 'mouse' && grip.is === 'chips') point(p)
    else if (s.pointed) store.setState({ pointed: null })
    const at = { x: p.x, y: p.y }
    const hand: Hand = {
      pointer: p.id,
      by: p.by,
      above: aboveFinger(layout().height),
      grip,
      start: at,
      at,
      moved: false
    }
    store.setState(
      grip.is === 'peek'
        ? { hand, peek: grip.from || 0.08, pointed: null, hover: null }
        : { hand, hover: null }
    )
    path = [at]
    if (grip.is === 'chips' && p.by === 'finger') gather(1)
    return true
  }

  /** So many chips off this stack come up into your fingers, those already there included. */
  function gather(n: number) {
    const { hand, things, table: said } = store.getState()
    if (hand?.grip.is !== 'chips') return
    const { kind, stack } = hand.grip
    const more = n - chipsIn(things, 'fingers').length
    const chips = stackFromTop(things, said!.me!, kind, stack).slice(0, more)
    if (more > 0) table.move(take(things, chips), COMES_UP)
  }
  /** Whether a finger on a stack is still gripping, and not carrying yet. */
  function grips(at: Point) {
    const { hand, things, table: said } = store.getState()
    if (hand?.grip.is !== 'chips') return false
    path.push(at)
    const { kind, stack } = hand.grip
    const left = stackFromTop(things, said!.me!, kind, stack).length
    const high = left + chipsIn(things, 'fingers').length
    const { count, lifted } = readGrip(path, high, layout().height)
    gather(count)
    return !lifted
  }

  function move(p: Pointer) {
    const s = store.getState()
    if (p.by === 'mouse') mouse = p
    if (!s.hand) return p.by === 'mouse' ? point(p) : undefined
    if (s.hand.pointer !== p.id) return
    const hand = { ...s.hand, at: { x: p.x, y: p.y } }
    if (hand.grip.is === 'peek') {
      const up = hand.start.y - hand.at.y
      if (!hand.moved && Math.abs(up) < 5) return
      const tall = layout().mine.hidden.size * 2.8 * 0.435
      bendPeek(store, Math.max(0, Math.min(1, hand.grip.from + up / tall)), {
        ...hand,
        moved: true
      })
      return
    }
    if (s.hand.moved)
      return store.setState({ hand, target: carriedTo(s, layout(), hand) })
    if (hand.by === 'finger' && hand.grip.is === 'chips') {
      const carries = !grips(hand.at)
      return store.setState({
        hand: { ...hand, moved: carries },
        target: carries ? carriedTo(store.getState(), layout(), hand) : null
      })
    }
    const far = Math.hypot(p.x - hand.start.x, p.y - hand.start.y)
    const wobble =
      hand.by === 'mouse' ? MOUSE_WOBBLES : layout().mine.stacks.size / 4
    if (far < wobble) return
    store.setState({ hand: { ...hand, moved: true } })
    lift(hand)
    store.setState({ target: carriedTo(store.getState(), layout(), hand) })
  }
  /** What a mouse takes, and what lies on the cloth, leaves its place when it's first moved. */
  function lift({ grip }: Hand) {
    const { things, table: said, pointed } = store.getState()
    if (grip.is === 'won') return collect(here, grip, true)
    if (grip.is === 'cloth')
      table.move(take(things, chipsIn(things, 'cloth')), 0)
    if (grip.is !== 'chips') return
    const stack = stackFromTop(things, said!.me!, grip.kind, grip.stack)
    const chips = stack.slice(0, pointed?.n ?? 1)
    table.move(take(things, chips), 0, { pointed: null })
  }

  /** A mouse points into the same thing it could take hold of. Redrawing can
   * withdraw that grip, but makes no new sound on its own. */
  function point(p: Pointer, deliberate = true) {
    const s = store.getState()
    if (!s.table) return clearHover()
    const grip = targetAt(s, layout(), p, true)
    const hover = grip
      ? { is: grip.is, ...('id' in grip && { id: grip.id }) }
      : null
    const sameHover = s.hover?.is === hover?.is && s.hover?.id === hover?.id
    if (grip?.is !== 'chips') {
      if (s.pointed || !sameHover) store.setState({ pointed: null, hover })
      return
    }
    const { kind, stack } = grip
    const chips = stackFromTop(s.things, s.table.me!, kind, stack)
    const high = chips.length
    const same = s.pointed?.kind === kind && s.pointed.stack === stack
    const before = same ? s.pointed!.n : null
    const n = chipsPointedAt(p.y, high, layout().mine.stacks, before)
    const pointed = { kind, stack, n, from: high - n }
    if (n !== before || !sameHover || s.pointed?.from !== pointed.from)
      store.setState({
        pointed,
        hover,
        ...(deliberate &&
          n !== before &&
          hearGrip() && {
            contact: {
              kind: 'chip part',
              ids: chips.slice(0, n).map(c => c.id)
            }
          })
      })
  }

  function clearHover() {
    mouse = null
    const s = store.getState()
    if (!s.hand && (s.hover || s.pointed))
      store.setState({ hover: null, pointed: null })
  }

  function up(p: Pointer) {
    const { hand, things, table: said } = store.getState()
    if (hand?.pointer !== p.id) return
    if (p.by === 'mouse') mouse = p
    const { grip } = hand
    if (grip.is === 'peek') {
      const peek = hand.moved
        ? !!grip.from && store.getState().peek > 0.65
        : !grip.from
      return finishPeek(store, peek ? 1 : 0)
    }
    if (grip.is === 'card') return hand.moved ? dropCard(here) : tapCard(here)
    if (grip.is === 'hand') {
      const high = layout().mine.open.size
      if (hand.start.y - hand.at.y > high) say(act(said!, { k: 'fold' }))
      return table.move(
        things,
        GOES_BACK,
        { hand: null, target: null },
        grip.ids,
        true
      )
    }
    if (grip.is === 'deck') return dropDeck(here)
    if (hand.moved) {
      redraw()
      const released = { ...hand, at: { x: p.x, y: p.y } }
      store.setState({
        hand: released,
        target: observedTarget(store.getState(), layout(), released)
      })
      return dropChips(here)
    }
    if (grip.is === 'won') return collect(here, grip)
    tapChips(hand)
  }
  /** Let go without having moved: what you hold goes onto the cloth, and a chip on the cloth comes back. */
  function tapChips({ grip, by }: Hand) {
    const { things, table: said, pointed } = store.getState()
    const me = said!.me!
    if (grip.is === 'cloth')
      return table.move(takeBack(things, me, grip.kind), GOES_BACK, {
        hand: null,
        target: null
      })
    if (grip.is === 'chips' && by === 'mouse') {
      const stack = stackFromTop(things, me, grip.kind, grip.stack)
      const chips = stack.slice(0, pointed?.n ?? 1)
      table.move(take(things, chips), 0, { pointed: null })
    }
    // Several chips gripped and let go on their stack are back in it.
    const one = chipsIn(store.getState().things, 'fingers').length === 1
    const laysOut = said!.options && (one || by === 'mouse')
    dropChips(here, laysOut ? 'cloth' : `stacks:${me}`)
  }

  function cancel(id: number) {
    const { hand, things, table: said } = store.getState()
    if (hand?.pointer !== id) return
    const { grip } = hand
    if (grip.is === 'peek') return finishPeek(store, grip.from)
    if (grip.is === 'deck') return dropDeck(here, true)
    if (grip.is === 'cloth') return returnChips(here, null, true)
    if (grip.is === 'won' && !hand.moved)
      return store.setState({ hand: null, target: null })
    const cards = grip.is === 'hand' ? grip.ids : 'id' in grip ? [grip.id] : []
    table.move(
      letGo(things, said!.me!),
      GOES_BACK,
      { hand: null, target: null },
      cards,
      true
    )
  }
  function redraw() {
    const state = store.getState()
    if (!state.hand) {
      if (mouse) point(mouse, false)
      return
    }
    if (!state.hand.moved || !state.target) return
    const target = observedTarget(state, layout())
    if (target !== state.target) store.setState({ target })
  }
  function watch() {
    return store.subscribe((s, before) => {
      if (
        s.table !== before.table ||
        s.things !== before.things ||
        s.quiet !== before.quiet ||
        s.said !== before.said ||
        s.released !== before.released ||
        s.trips !== before.trips ||
        (!s.hand && !!before.hand)
      )
        redraw()
    })
  }
  return { down, move, up, cancel, clearHover, redraw, watch }
}
