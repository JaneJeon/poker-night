// An offer belongs to the place your hand entered. Other people's acts may withdraw it, but must not silently replace it.
import type { Chips, Move } from '../../engine.ts'
import { offerAt, type Offer } from '../things/offers.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn } from '../things/thing.ts'
import { fromWon } from './grip.ts'
import { stackSource, unsaidChips } from '../things/stack-places.ts'
import type { DropTarget, TableState } from './state.ts'

export type Carrying = Pick<
  TableState,
  'table' | 'things' | 'hand' | 'target'
> &
  Partial<Pick<TableState, 'exchangeReady' | 'pendingExchange'>>
const NOTHING: Offer = { does: 'nothing', why: null }

function quote(
  state: Carrying,
  place: ChipPlace,
  promised?: Extract<Offer, { does: 'exchange' }>
): Offer {
  const { table, things, hand } = state
  if (!table?.me || (!promised && !chipsIn(things, 'fingers').length))
    return NOTHING
  const won = fromWon(hand)
  if (won !== undefined && (won !== table.hand?.no || !table.hand.over))
    return NOTHING
  const offer = offerAt(place, table, things, promised, won !== undefined)
  if (
    hand?.grip.is === 'cloth' &&
    (offer.does === 'exchange' || offer.does === 'lend')
  )
    return NOTHING
  if (
    offer.does === 'bet' &&
    stackSource(table, unsaidChips(things), offer.chips) === null
  )
    return { does: 'nothing', why: { why: 'table changed' } }
  if (
    offer.does === 'lend' &&
    stackSource(
      table,
      chipsIn(things, 'fingers'),
      offer.chips,
      won !== undefined
    ) === null
  )
    return { does: 'nothing', why: { why: 'table changed' } }
  if (offer.does === 'exchange') {
    if (
      state.exchangeReady === false ||
      (state.pendingExchange && !state.pendingExchange.uncertain)
    )
      return NOTHING
    const source = stackSource(
      table,
      chipsIn(things, 'fingers'),
      offer.give,
      won !== undefined
    )
    if (source === null) return NOTHING
    return source ? { ...offer, source } : offer
  }
  return offer
}

/** Enter a place once. Tiny moves within the place keep the same offer. */
export function targetAtPlace(
  state: Carrying,
  place: ChipPlace | null
): DropTarget | null {
  if (!place) return null
  if (state.target?.place === place) return state.target
  return { place, offer: quote(state, place) }
}

/** What can be shown and done now. An exchange does not become a bet when the turn passes. */
export function offeredAt(state: Carrying, place: ChipPlace): Offer {
  const promised = state.target?.place === place ? state.target.offer : null
  const now = quote(
    state,
    place,
    promised?.does === 'exchange' ? promised : undefined
  )
  if (!promised || sameOffer(promised, now)) return now
  return now.does === 'nothing' && now.why
    ? now
    : promised.does === 'exchange'
      ? { does: 'nothing', why: { why: 'nobody can change it' } }
      : NOTHING
}

const equalChips = (a: Chips | undefined, b: Chips | undefined) =>
  a?.join() === b?.join()

function sameMove(a: Move, b: Move): boolean {
  if (a.k === 'raise' && b.k === 'raise')
    return a.to === b.to && equalChips(a.c, b.c)
  if (a.k === 'call' && b.k === 'call') return equalChips(a.c, b.c)
  return a.k === b.k && (a.k === 'check' || a.k === 'fold')
}

function sameOffer(a: Offer, b: Offer): boolean {
  if (a.does === 'bet' && b.does === 'bet')
    return sameMove(a.move, b.move) && equalChips(a.chips, b.chips)
  if (a.does === 'exchange' && b.does === 'exchange')
    return (
      a.with === b.with &&
      a.from === b.from &&
      a.seq === b.seq &&
      a.no === b.no &&
      JSON.stringify(a.source) === JSON.stringify(b.source) &&
      equalChips(a.give, b.give) &&
      equalChips(a.gets, b.gets)
    )
  if (a.does === 'lend' && b.does === 'lend')
    return a.to === b.to && equalChips(a.chips, b.chips)
  return (
    a.does === b.does &&
    (a.does === 'home' || a.does === 'lay out' || a.does === 'nothing')
  )
}
