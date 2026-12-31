// Choosing the rest of a call: the button and the outline must agree about what you still need.
import { exact, NONE, plus, worth, type Chips } from '../../engine.ts'
import { personOf, type Said } from './said.ts'

export function callRemainder(
  table: Said,
  laid: Chips,
  owed: number
): Chips | null {
  const already = worth(laid)
  if (already >= owed) return NONE
  const own = personOf(table, table.me!)!.has
  const { pay } = table
  if (!already && pay?.n === owed && pay.c && !worth(pay.back)) return pay.c
  return exactRemainder(own, laid, owed, table.hand!.street > 1)
}

/** Count an amount using the chosen chips before taking anything else out of the stacks. */
export function exactRemainder(
  has: Chips,
  selected: Chips,
  amount: number,
  black: boolean
): Chips | null {
  const left = plus(has, selected, -1)
  const n = amount - worth(selected)
  if (
    n < 0 ||
    selected.some(c => c < 0) ||
    left.some(c => c < 0) ||
    (!black && selected[0])
  )
    return null
  return exact(left, n, black)
}
