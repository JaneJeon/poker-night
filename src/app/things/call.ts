import { exact, plus, worth, type Chips } from '../../engine.ts'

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
