// The table can withdraw the offer beneath carried chips, but cannot choose a place for their owner.
import {
  canDrop,
  enterDrop,
  observeDrop,
  type DropAim
} from '../../drop-intent.ts'
import { plus, worth } from '../../engine.ts'
import type { Layout } from '../layout/layout.ts'
import type { Point } from '../layout/spot.ts'
import { placeUnder } from '../layout/under.ts'
import { offerAt, type Offer } from '../things/offers.ts'
import type { ChipPlace } from '../things/place.ts'
import { personOf } from '../things/said.ts'
import { chipsIn, count } from '../things/thing.ts'
import { fromWon, heldAt, type Hand } from './grip.ts'
import type { Exchange } from '../talk/talk.ts'
import type { DropTarget, TableState } from './state.ts'

export type Carrying = Pick<TableState, 'table' | 'things' | 'hand' | 'target'>
const NOTHING: Offer = { does: 'nothing', why: null }

function quote(
  state: Carrying,
  place: ChipPlace | null,
  promised?: Offer
): Offer {
  const { table, things, hand } = state
  if (!place || !table?.me || !chipsIn(things, 'fingers').length) return NOTHING
  const won = fromWon(hand)
  if (won !== undefined && (won !== table.hand?.no || !table.hand.over))
    return NOTHING
  const wanted = promised?.does === 'exchange' ? promised.gets : undefined
  const offer = offerAt(place, table, things, !!wanted, wanted)
  if (
    hand?.grip.is === 'cloth' &&
    (offer.does === 'exchange' || offer.does === 'lend')
  )
    return NOTHING
  return offer
}

/** Quote what will actually be done. An exchange is the two mixes and holder, whichever swaps can still do it. */
function meaning(state: Carrying, offer: Offer): string | null {
  const h = state.table?.hand
  switch (offer.does) {
    case 'nothing':
      return null
    case 'exchange':
      return JSON.stringify([
        offer.does,
        offer.with,
        offer.give,
        offer.gets,
        fromWon(state.hand)
      ])
    case 'bet':
      return JSON.stringify([
        offer,
        h?.no,
        h?.n,
        worth(offer.chips) === personOf(state.table!, state.table!.me!)?.chips
      ])
    case 'lend':
      return JSON.stringify([offer, fromWon(state.hand)])
    case 'lay out':
      return JSON.stringify([
        offer.does,
        h?.no,
        h?.n,
        plus(
          count(chipsIn(state.things, 'fingers')),
          count(chipsIn(state.things, 'cloth'))
        )
      ])
    case 'home':
      return offer.does
  }
}

function aimAt(
  state: Carrying,
  layout: Layout,
  at: Point,
  promised?: DropTarget | null
) {
  const place = placeUnder(layout, at, !!state.table?.options)
  const keep =
    promised?.place === place && canDrop(promised.entry)
      ? promised.offer
      : undefined
  const offer = quote(state, place, keep)
  const aim: DropAim = { place, quote: meaning(state, offer) }
  return { place, offer, aim }
}

/** A redraw may preserve an entered offer or withdraw it. It cannot enter another. */
export function observedTarget(
  state: Carrying,
  layout: Layout,
  hand = state.hand
): DropTarget | null {
  const old = state.target
  if (!hand || !old) return null
  const at = heldAt(hand)
  const { place, offer, aim } = aimAt(state, layout, at, old)
  const entry = observeDrop(old.entry, aim, at)
  return entry === old.entry &&
    JSON.stringify(offer) === JSON.stringify(old.offer)
    ? old
    : { place, offer, entry }
}

/** First see what the old point now means, then follow the movement the owner makes. */
export function carriedTo(
  state: Carrying,
  layout: Layout,
  hand: Hand
): DropTarget | null {
  const { grip } = hand
  if (grip.is !== 'chips' && grip.is !== 'cloth' && grip.is !== 'won')
    return null
  const before = observedTarget(state, layout)
  const at = heldAt(hand)
  const { place, offer, aim } = aimAt(state, layout, at, before)
  const wobble = hand.by === 'mouse' ? 5 : layout.mine.stacks.size / 4
  return { place, offer, entry: enterDrop(before?.entry, aim, at, wobble) }
}

/** What would enter the pile now, including the chips already laid out. */
export function paymentInHand({
  hand,
  target
}: Pick<Carrying, 'hand' | 'target'>) {
  return hand?.moved && target?.offer.does === 'bet' && canDrop(target.entry)
    ? target.offer.chips
    : null
}

/** Release, its words, the active outline and the returning chips all use the same entered offer. */
export function offeredAt(state: Carrying, place: ChipPlace): Offer {
  const t = state.target
  if (t?.place !== place) return quote(state, place)
  if (canDrop(t.entry) || t.offer.does === 'nothing') return t.offer
  return NOTHING
}

/** What letting go for this offer says. */
export function exchangeOf(
  offer: Extract<Offer, { does: 'exchange' }>,
  fromWon?: number
): Exchange {
  const { with: other, give, gets, by } = offer
  return { t: 'exchange', with: other, c: give, back: gets, by, fromWon }
}
