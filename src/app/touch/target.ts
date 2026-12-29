// What your hand would take hold of at a point.
import type { Layout } from '../layout/layout.ts'
import type { Point } from '../layout/spot.ts'
import { thingUnder } from '../layout/under.ts'
import { peekCards } from '../state/peek.ts'
import { aroundOf } from '../state/around.ts'
import type { TableState } from '../state/state.ts'
import { stackOf } from '../things/hand.ts'
import { at } from '../things/place.ts'
import { seatOf, type Said } from '../things/said.ts'
import { cardsIn, type Card, type Chip } from '../things/thing.ts'
import type { Grip } from '../state/grip.ts'

export function targetAt(s: TableState, l: Layout, p: Point): Grip | null {
  if (!s.table) return null
  const thing = thingUnder(l, s.things, p, aroundOf(s, null))
  if (!thing) return null
  return thing.is === 'chip' ? ofChip(thing, s) : ofCard(thing, s.table, s)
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
  return chip.place === 'cloth' ? { is: 'cloth', kind } : null
}
function ofCard(card: Card, table: Said, s: TableState): Grip | null {
  const { me } = table
  if (card.place === `hidden:${me}` && !card.up && peekCards(s).length)
    return { is: 'peek', from: s.peek }
  if (s.quiet || s.trips.get(card.id)?.covered) return null
  if (card.place === 'spots' || card.place === `hand:${me}`)
    return seatOf(table, me)?.ready ? null : { is: 'card', id: card.id }
  if (card.place === 'deck')
    return table.deal && !s.quiet ? { is: 'deck', id: topOfDeck(s) } : null
  if (at(card.place) === 'open' && card.place === `open:${me}` && table.options)
    return { is: 'hand', ids: yourCards(s, me!) }
  return null
}
const topOfDeck = (s: TableState) => cardsIn(s.things, 'deck').at(-1)!.id
const yourCards = (s: TableState, me: string) =>
  [
    ...cardsIn(s.things, `open:${me}`),
    ...cardsIn(s.things, `hidden:${me}`)
  ].map(c => c.id)
