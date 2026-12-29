// Ask the same exchange rules the room uses to predict exactly what the carried chips return.
import { plus, type Chips } from '../../engine.ts'
import { planExchange } from '../../exchange.ts'

export interface Exchange {
  gets: Chips
  /** Which of the exchanges in the rules it takes, one after the other. */
  swaps: number[]
}

/** The hand already holds `gives`; `mine` is what still lies on that owner's stacks. */
export function exchangeFor(
  gives: Chips,
  mine: Chips,
  theirs: Chips
): Exchange | null {
  const plan = planExchange(gives, theirs, plus(mine, gives))
  return plan && { gets: plan.get, swaps: plan.by }
}
