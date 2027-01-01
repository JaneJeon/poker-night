// "Next hand" is one press. What it does is what a table does then, in that order: tidy up, everybody's white, the cards.
import { NONE, plus, type Chips } from '../../engine.ts'
import type { Said } from '../things/said.ts'
import { step, type Step } from './step.ts'

/** Two holders change chips. 'pot' is the heap. */
export function swapped(
  t: Said,
  who: string,
  other: string,
  give: Chips,
  get: Chips
): Said {
  const at = (id: string, has: Chips) =>
    id === who
      ? plus(plus(has, give, -1), get)
      : id === other
        ? plus(plus(has, get, -1), give)
        : has
  return {
    ...t,
    players: t.players.map(p => ({ ...p, has: at(p.id, p.has) })),
    hand: t.hand && { ...t.hand, pot: at('pot', t.hand.pot) }
  }
}

export function newHand(was: Said, now: Said): Step[] {
  const h = now.hand!
  const out = [
    step(
      'tidy',
      { ...was, hand: null, players: seated(was, now) },
      was.hand ? 150 : 100
    )
  ]
  let last = out[0].table
  if (was.hand) {
    // The old cards and the upright deck lie apart for a beat. If the keeper
    // has changed, the deck travels to the dealer before the return joins it.
    if (last.dealer !== now.dealer) {
      last = { ...last, dealer: now.dealer }
      out.push(step('deck', last, 0))
    }
    out.push(step('return', last, 0))
  }
  // Whoever has no white gets one changed first.
  for (const { id, change } of h.changed) {
    last = swapped(last, id, change.who, change.give, change.get)
    out.push(step('exchange', last, 250))
  }
  const noCards = { ...h, seats: [], over: null }
  out.push(step('ante', { ...now, hand: noCards }, 150))
  out.push(step('deal', now, 0))
  return out
}
/** Those who are at the table now, with what they had before the antes. */
const seated = (was: Said, now: Said) =>
  now.players.map(p => was.players.find(q => q.id === p.id) ?? p)

export const noBets = <S extends { bet: number; put: Chips }>(seats: S[]) =>
  seats.map(s => ({ ...s, bet: 0, put: NONE }))
