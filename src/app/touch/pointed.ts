// How many chips a mouse means when it points into a stack.
import { RISE } from '../draw/chip-shape.ts'
import type { StackGround } from '../layout/layout.ts'

const STICKS = 0.16 // keep the current grip near the boundary between two edges

/** The whole face belongs to the top chip. Below it each visible edge adds one. */
export function chipsPointedAt(
  y: number,
  high: number,
  { floor, size }: Pick<StackGround, 'floor' | 'size'>,
  before: number | null
): number {
  const edge = (size * RISE) / 100
  const below = (y - (floor - high * edge)) / edge
  if (below <= 0) return 1
  const n = Math.min(high, 1 + Math.ceil(below))
  if (
    before &&
    Math.abs(before - n) === 1 &&
    Math.abs(below - (Math.min(before, n) - 1)) < STICKS
  )
    return before
  return n
}
