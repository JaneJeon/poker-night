// "Next hand" is one press. What it does is what a table does then, in that order: tidy up, everybody's white, the cards.
import { NONE, plus, type Chips } from '../../engine.ts'
import { packed, type StackTake } from '../../stack-layout.ts'
import { changedColumns, stackEpoch } from '../things/stack-places.ts'
import type { Said } from '../things/said.ts'
import { step, type Step } from './step.ts'

/** Two holders change chips. 'pot' is the heap. */
export function swapped(
  t: Said,
  who: string,
  other: string,
  give: Chips,
  get: Chips,
  source?: StackTake
): Said {
  const at = (id: string, has: Chips) =>
    id === who
      ? plus(plus(has, give, -1), get)
      : id === other
        ? plus(plus(has, get, -1), give)
        : has
  return {
    ...t,
    players: t.players.map(p => ({
      ...p,
      has: at(p.id, p.has),
      ...(p.id === who
        ? changedColumns(t, who, give, get, source)
        : p.id === other
          ? changedColumns(t, other, get, give)
          : {})
    })),
    hand: t.hand && { ...t.hand, pot: at('pot', t.hand.pot) }
  }
}

export function newHand(was: Said, now: Said): Step[] {
  const h = now.hand!
  const out = [
    step('tidy', { ...was, hand: null, players: seated(was, now) }, 100)
  ]
  let last = out[0].table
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
  now.players.map(p => {
    const before = was.players.find(q => q.id === p.id) ?? p
    return stackEpoch(was) === null
      ? before
      : { ...before, columns: packed(before.has) }
  })

export const noBets = <S extends { bet: number; put: Chips }>(seats: S[]) =>
  seats.map(s => ({ ...s, bet: 0, put: NONE }))
