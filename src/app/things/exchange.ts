// What you'd get for some chips: always the same worth, in chips the other holder really has.
import { CASE, SWAPS, type Chips } from '../../engine.ts'

export interface Exchange {
  gets: Chips
  /** Which of the exchanges in the rules it takes, one after the other. */
  swaps: number[]
}
const [BLACK_TO_REDS, RED_TO_WHITES, WHITES_TO_RED, REDS_TO_BLACK] =
  SWAPS.keys()
const times = (n: number, swap: number) => Array<number>(n).fill(swap)

/** `mine` is what you'd be left with. If more than one exchange is possible it's the one that brings what you're shortest of. */
export function exchangeFor(
  gives: Chips,
  mine: Chips,
  theirs: Chips
): Exchange | null {
  const possible = all(gives).filter(e =>
    e.gets.every((n, i) => n <= theirs[i])
  )
  const shortage = ({ gets }: Exchange) =>
    Math.min(...gets.map((n, i) => (n ? mine[i] / CASE[i] : Infinity)))
  possible.sort((a, b) => shortage(a) - shortage(b))
  return possible[0] ?? null
}
function all([blacks, reds, whites]: Chips): Exchange[] {
  if (blacks && !reds && !whites)
    return [
      { gets: [0, 5 * blacks, 0], swaps: times(blacks, BLACK_TO_REDS) },
      ...(blacks === 1
        ? [{ gets: [0, 4, 10] as Chips, swaps: [BLACK_TO_REDS, RED_TO_WHITES] }]
        : [])
    ]
  if (reds && !blacks && !whites)
    return [
      { gets: [0, 0, 10 * reds], swaps: times(reds, RED_TO_WHITES) },
      ...(reds % 5 === 0
        ? [
            {
              gets: [reds / 5, 0, 0] as Chips,
              swaps: times(reds / 5, REDS_TO_BLACK)
            }
          ]
        : [])
    ]
  if (whites && whites % 10 === 0 && !blacks && !reds)
    return [
      { gets: [0, whites / 10, 0], swaps: times(whites / 10, WHITES_TO_RED) }
    ]
  return []
}
