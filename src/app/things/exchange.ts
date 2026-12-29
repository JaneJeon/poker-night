// Ask the same exchange rules the room uses to predict exactly what the carried chips return.
import { plus, type Chips } from '../../engine.ts'
import { exchangeChoices, planExchange } from '../../exchange.ts'

export interface Exchange {
  gets: Chips
}

/** The hand already holds `gives`; `mine` is what still lies on that owner's stacks. */
export function exchangeFor(
  gives: Chips,
  mine: Chips,
  theirs: Chips,
  promised?: Chips
): Exchange | null {
  const own = plus(mine, gives)
  const plan = promised
    ? exchangeChoices(gives, theirs, own).find(p =>
        p.get.every((n, i) => n === promised[i])
      )
    : planExchange(gives, theirs, own)
  return plan ? { gets: plan.get } : null
}
