// How many chips a mouse means when it points into a stack.
import { RISE } from '../draw/chip-shape.ts'
import type { StackGround } from '../layout/layout.ts'

const TOP_FACE = 0.384 // from the foot of a chip up to the middle of its face, for a chip 1 wide
const STICKS = 0.68 // so many chips further before it means another one

/** On the top chip's face it's one, at the foot of the stack it's all of them, and in between it's even: each chip gets more room than its
 * edge has on the screen. */
export function chipsPointedAt(
  y: number,
  high: number,
  { floor, size }: StackGround,
  before: number | null
): number {
  const top = floor - size * (TOP_FACE + ((high - 1) * RISE) / 100)
  const each = (floor - 3 - top) / Math.max(1, high - 0.5)
  const n = (y - top) / each + 1
  if (before && Math.abs(n - before) < STICKS) return before
  return Math.max(1, Math.min(high, Math.round(n)))
}
