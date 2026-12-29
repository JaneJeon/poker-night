// How much of what you have may be bet right now, and why not more.
import { OPEN_CAP } from '../../engine.ts'
import { personOf, seatOf, type Said } from './said.ts'
import type { Kind } from './thing.ts'

/** Why something can't go where it was put. `who` is empty when it's you. */
export type Reason =
  | { why: 'no black in round 1' }
  | { why: 'at most this to open'; n: number }
  | { why: 'no all-in in round 1'; who: string; has: number }
  | { why: 'they only have'; who: string; has: number }
  | { why: 'more to call'; n: number }
  | { why: 'unmatchable raise'; n: number }
  | { why: 'ante needs change' }
  | { why: 'ten whites make a red' }
  | { why: 'one colour at a time' }
  | { why: 'nobody can change it' }
  | { why: 'table changed' }
  | { why: 'exchange unknown' }
  | { why: 'keep some for yourself' }
  | { why: 'loan leaves call' }

export interface Limit {
  /** In whites, on top of what you've already bet this round. */
  most: number
  why: Reason | null
}

/** Null when it isn't your turn. */
export function limitFor(t: Said, kind: Kind): Limit | null {
  const o = t.options
  const h = t.hand
  const mine = seatOf(t, t.me)
  if (!o || !h || !mine) return null
  const first = h.street === 1
  if (first && kind === 'black')
    return { most: 0, why: { why: 'no black in round 1' } }
  return { most: Math.max(o.max - mine.bet, o.call), why: whyNotMore(t) }
}
function whyNotMore(t: Said): Reason | null {
  const h = t.hand!
  const inPlay = h.seats
    .filter(s => !s.folded)
    .map(s => {
      const has = personOf(t, s.id)!.chips
      return { id: s.id, has, could: s.bet + has }
    })
    .filter(s => s.has > 0)
    .sort((a, b) => a.could - b.could)
  if (h.street === 1) {
    const [poorest] = inPlay
    if (h.high > 0 || poorest.could <= OPEN_CAP)
      return {
        why: 'no all-in in round 1',
        who: poorest.id === t.me ? '' : poorest.id,
        has: poorest.has
      }
    return { why: 'at most this to open', n: OPEN_CAP }
  }
  const richest = inPlay.filter(s => s.id !== t.me).at(-1)
  return richest
    ? { why: 'they only have', who: richest.id, has: richest.has }
    : null
}
