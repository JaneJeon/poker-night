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
  const left = plus(own, laid, -1)
  if (left.some(n => n < 0)) return null
  return exact(left, owed - already, table.hand!.street > 1)
}
