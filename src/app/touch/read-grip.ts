// How many chips a finger has hold of, read from the way it went and nothing else.
//
// A finger starts on the top chip. Running it down the stack grips deeper, and everything above the deepest point comes along. Going up
// again, or out to the side, lifts those chips off. How long any of it takes makes no difference.
import type { Point } from '../layout/spot.ts'

export interface FingerGrip {
  count: number
  lifted: boolean
}

const PER_CHIP = 7 // pixels down for one more chip
const WOBBLE = 12 // a finger that taps moves less than this
const ASIDE = 20 // half a stack is about this wide

/** `path` is where the finger has been so far, `chips` how high the stack is, and `lowest` the lowest point a finger can get to. */
export function readGrip(
  path: Point[],
  chips: number,
  lowest: number
): FingerGrip {
  const [start] = path
  const room = lowest - start.y - WOBBLE
  const each = room / Math.max(1, chips - 2)
  const perChip = Math.max(1, Math.min(PER_CHIP, each))
  let count = 1
  let deepest = start
  let grippedAt = start
  for (const point of path) {
    const up = deepest.y - point.y > WOBBLE
    const aside = Math.abs(point.x - grippedAt.x) > ASIDE
    if (up || aside) return { count, lifted: true }
    if (point.y > deepest.y) deepest = point
    const further = Math.floor((deepest.y - start.y - WOBBLE) / perChip)
    const reached = further < 0 ? 1 : Math.min(chips, 2 + further)
    if (reached > count) {
      count = reached
      grippedAt = point
    }
  }
  return { count, lifted: false }
}
