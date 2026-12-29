// Lifted and shade at the end of a hand: the cards that make up each shown hand are lifted, the rest lie in shade.
// During a hand neither comes from here: nothing is lifted but what its owner holds, and nothing is shaded.
import type { Best } from '../../engine.ts'
import type { Said } from '../things/said.ts'

export interface ShownHand {
  /** The faces of the five cards that count. */
  lifted: number[]
  /** The faces of the cards that don't. */
  shaded: number[]
  best: Best
}

/** For everybody whose hand was shown, which of their cards count. Empty while a hand is played, and when everybody else folded. */
export function shown(said: Said): Record<string, ShownHand> {
  const hand = said.hand
  const over = hand?.over
  if (!hand || !over) return {}
  const out: Record<string, ShownHand> = {}
  for (const who of over.shown) {
    const seat = hand.seats.find(s => s.id === who)!
    const best = over.best[who]
    const down = (seat.down ?? []).filter(card => card !== null)
    const all = [...down, ...seat.up]
    out[who] = {
      best,
      lifted: all.filter(card => best.cards.includes(card)),
      shaded: all.filter(card => !best.cards.includes(card))
    }
  }
  return out
}
