// The lit name: the table is waiting for this person. It means nothing else.
import { dealNeedsChange, seatOf, type Said } from '../things/said.ts'
import type { Reason } from '../things/limits.ts'
import type { TableState } from '../state/state.ts'

/** Whose names are lit. Nobody's while something is still going on, because then nobody is waited for yet. */
export function lit(said: Said, quiet: boolean): string[] {
  if (quiet || dealNeedsChange(said)) return []
  const hand = said.hand
  const dealer = said.dealer ? [said.dealer] : []
  if (!hand || hand.over)
    return said.players.filter(p => p.on && p.chips > 0).length > 1
      ? dealer
      : []
  if (hand.due) return dealer
  if (hand.street === 0) return hand.seats.filter(choosing).map(s => s.id)
  return hand.turn ? [hand.turn] : []
}
const choosing = (seat: { folded: boolean; ready: boolean }) =>
  !seat.folded && !seat.ready

/** The table waits for your bet: the only thing that is called your turn. */
export const yourTurn = (said: Said, quiet: boolean) =>
  !quiet && !!said.me && !!said.options && said.hand?.turn === said.me

/** You still have two cards to choose. */
export function youChoose(said: Said): boolean {
  const seat = seatOf(said, said.me)
  const hand = said.hand
  return !!hand && hand.street === 0 && !hand.over && !!seat && choosing(seat)
}

/** The keeper can see why Deal is absent. Other seats still see the deck by its owner. */
export function blockedDeal(s: TableState): Reason | null {
  const { table, quiet, said, hand, pendingExchange } = s
  if (
    !table?.me ||
    quiet ||
    said ||
    hand ||
    (pendingExchange && !pendingExchange.uncertain)
  )
    return null
  return table.me === (table.dealBlockedFor ?? table.dealer) &&
    dealNeedsChange(table)
    ? { why: 'ante needs change' }
    : null
}
