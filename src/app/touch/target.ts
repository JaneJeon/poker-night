// What your hand would take hold of at a point.
import type { Layout } from '../layout/layout.ts'
import type { Point } from '../layout/spot.ts'
import { thingUnder } from '../layout/under.ts'
import { peekCards } from '../state/peek.ts'
import { aroundOf } from '../state/around.ts'
import type { TableState } from '../state/state.ts'
import { freeSpots, stackOf } from '../things/hand.ts'
import { at } from '../things/place.ts'
import { isYourTurn, seatOf, type Said } from '../things/said.ts'
import { cardsIn, type Card, type Chip } from '../things/thing.ts'
import type { Grip } from '../state/grip.ts'

export function targetAt(
  s: TableState,
  l: Layout,
  p: Point,
  keepPointed = false
): Grip | null {
  if (!s.table || s.said || s.released) return null
  const around = aroundOf(s, null)
  const thing = thingUnder(l, s.things, p, around)
  if (thing)
    return thing.is === 'chip' ? ofChip(thing, s) : ofCard(thing, s.table, s)
  // Parting a stack must not take the point you just chose out from under
  // the mouse. Keep only the same stock's original footprint. If another
  // object now lies there, the actual hit already took precedence.
  const pointed = s.pointed
  if (!keepPointed || !pointed) return null
  const original = thingUnder(l, s.things, p, { ...around, parted: null })
  return original?.is === 'chip' &&
    original.place === `stacks:${s.table.me}` &&
    original.kind === pointed.kind &&
    stackOf(original) === pointed.stack
    ? ofChip(original, s)
    : null
}
function ofChip(chip: Chip, s: TableState): Grip | null {
  const table = s.table!
  const { kind } = chip
  if (
    chip.place === `won:${table.me}` &&
    table.hand?.over &&
    !s.quiet &&
    !s.trips.has(chip.id)
  )
    return { is: 'won', id: chip.id, no: table.hand.no }
  if (chip.place === `stacks:${table.me}`)
    return { is: 'chips', kind, stack: stackOf(chip) }
  return chip.place === 'cloth' && isYourTurn(table)
    ? { is: 'cloth', kind, no: table.hand!.no, n: table.hand!.n }
    : null
}
function ofCard(card: Card, table: Said, s: TableState): Grip | null {
  const { me } = table
  if (card.place === `hidden:${me}` && !card.up && peekCards(s).length)
    return { is: 'peek', from: s.peek }
  if (s.quiet || s.trips.get(card.id)?.covered) return null
  if (card.place === 'spots' || card.place === `hand:${me}`) {
    const seat = seatOf(table, me)
    if (!seat || seat.ready || seat.folded) return null
    if (card.place !== 'spots' && !freeSpots(s.things).length) return null
    return { is: 'card', id: card.id }
  }
  if (card.place === 'deck') {
    const top = deckToDeal(s)
    return top ? { is: 'deck', id: top.id } : null
  }
  if (at(card.place) === 'open' && card.place === `open:${me}` && table.options)
    return { is: 'hand', ids: yourCards(s, me!) }
  return null
}
/** The card you can deal by moving, while the table waits for your word. */
export function deckToDeal(s: TableState) {
  if (!s.table?.deal || s.quiet || s.said) return
  const top = cardsIn(s.things, 'deck').at(-1)
  if (top && !s.trips.get(top.id)?.covered) return top
}
const yourCards = (s: TableState, me: string) =>
  [
    ...cardsIn(s.things, `open:${me}`),
    ...cardsIn(s.things, `hidden:${me}`)
  ].map(c => c.id)
