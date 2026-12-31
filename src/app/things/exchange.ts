// Asks the same rules the table uses what the carried chips would bring back.
import { plus, type Chips } from '../../engine.ts'
import { planExchange } from '../../exchange.ts'

/** The hand already holds `gives`; `mine` is what still lies on that owner's stacks. */
export function exchangeFor(
  gives: Chips,
  mine: Chips,
  theirs: Chips,
  wanted?: Chips
) {
  const plan = planExchange(gives, theirs, plus(mine, gives), wanted)
  return plan && { gets: plan.get, by: plan.by }
}
