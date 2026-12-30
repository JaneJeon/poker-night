// The lit name: the table is waiting for this person. It means nothing else.
import { seatOf, type Said } from '../things/said.ts'

/** Whose names are lit. Nobody's while something is still going on, because then nobody is waited for yet. */
export function lit(said: Said, quiet: boolean): string[] {
  if (quiet) return []
  const hand = said.hand
  const dealer = said.dealer ? [said.dealer] : []
  if (!hand || hand.over)
    return said.players.filter(p => p.on && p.chips > 0).length > 1
      ? dealer
      : []
  if (hand.due) return dealerAway(said) ? [] : dealer
  if (hand.street === 0)
    return hand.seats
      .filter(seat => choosing(seat) && !cannotChoose(said, seat.id))
      .map(s => s.id)
  return hand.turn ? [hand.turn] : []
}
/** A present seat whose private cards belong to another browser cannot choose. A genuinely away player may still return. */
export function cannotChoose(said: Said, who: string): boolean {
  if (said.hand?.street !== 0) return false
  if (who === said.me) return !!seatOf(said, who)?.down?.includes(null)
  return !!said.players.find(p => p.id === who)?.on && said.skipIn?.[who] === 0
}

/** An absent dealer keeps the deck, but any seat in the current hand may deal. */
export function dealerAway(said: Said): boolean {
  return (
    !!said.hand?.due &&
    !said.hand.over &&
    said.players.some(p => p.id === said.dealer && !p.on)
  )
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
  // Cards that were dealt to another browser of yours can't be chosen from in this one.
  const canSee = !seat?.down?.includes(null)
  const isChoosing = hand?.street === 0 && !hand.over
  return isChoosing && !!seat && choosing(seat) && canSee
}
