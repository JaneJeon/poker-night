// How many chips a finger has hold of, read from the way it went and nothing else.
//
// A finger starts on the top chip. Running it down the stack grips deeper, and everything above the deepest point comes along. Going
// up again, or out to the side, lifts those chips off. How long any of it takes makes no difference.
export type Point = { x: number; y: number }
export type Grip = { count: number; lifted: boolean }

// `path` is where the finger has been so far, `chips` how high the stack is, and `lowest` the lowest point a finger can get to.
// page.ts sends this function to the browser as text, so what it needs is inside it.
export function readGrip(path: Point[], chips: number, lowest: number): Grip {
  const PER_CHIP = 7 // pixels down for one more chip
  const WOBBLE = 12 // a finger that taps moves less than this
  const ASIDE = 20 // half a stack is about this wide

  const start = path[0]
  const room = lowest - start.y - WOBBLE
  const perChip = Math.max(1, Math.min(PER_CHIP, room / Math.max(1, chips - 2)))
  let count = 1
  let deepest = start
  let grippedAt = start
  for (const point of path) {
    const lifted = deepest.y - point.y > WOBBLE || Math.abs(point.x - grippedAt.x) > ASIDE
    if (lifted) return { count, lifted }
    if (point.y > deepest.y) deepest = point
    const depth = deepest.y - start.y
    const reached = depth < WOBBLE ? 1 : Math.min(chips, 2 + Math.floor((depth - WOBBLE) / perChip))
    if (reached > count) {
      count = reached
      grippedAt = point
    }
  }
  return { count, lifted: false }
}
