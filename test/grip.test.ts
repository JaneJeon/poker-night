import { expect, test } from 'vitest'
import type { Point } from '../src/app/layout/spot.ts'
import { readGrip } from '../src/app/touch/read-grip.ts'

const LOWEST = 730
const START = { x: 40, y: 650 }

// A finger that goes from one place to the next in small steps, as a real one does.
function finger(...moves: [number, number][]): Point[] {
  const path: Point[] = [START]
  for (const [right, down] of moves) {
    const from = path.at(-1)!
    const steps = Math.max(1, Math.ceil(Math.hypot(right, down) / 3))
    for (let i = 1; i <= steps; i++)
      path.push({
        x: from.x + (right * i) / steps,
        y: from.y + (down * i) / steps
      })
  }
  return path
}
const grip = (path: Point[], chips = 10) => readGrip(path, chips, LOWEST)

test('a touch grips the top chip', () => {
  expect(grip(finger())).toEqual({ count: 1, lifted: false })
})

test('a tap that wobbles is still one chip, and still a tap', () => {
  for (const wobble of [
    [8, 0],
    [-8, 3],
    [0, 11],
    [0, -11]
  ] as [number, number][]) {
    expect(grip(finger(wobble))).toEqual({ count: 1, lifted: false })
  }
})

test('running down the stack grips one more chip at every step, and none is skipped', () => {
  const counts = finger([0, 90]).map(
    (_, i, path) => grip(path.slice(0, i + 1)).count
  )
  expect([...new Set(counts)]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})

test('holding still changes nothing, however long', () => {
  const path = finger([0, 34])
  const still = Array.from({ length: 1000 }, () => path.at(-1)!)
  expect(grip([...path, ...still])).toEqual(grip(path))
})

test('going up again lifts what was gripped, never fewer', () => {
  const { count } = grip(finger([0, 40]))
  expect(count).toBe(6)
  expect(grip(finger([0, 40], [0, -200]))).toEqual({ count, lifted: true })
})

test('going out to the side lifts as well', () => {
  expect(grip(finger([0, 40], [60, 0]))).toEqual({ count: 6, lifted: true })
  expect(grip(finger([60, 0]))).toEqual({ count: 1, lifted: true })
})

test('once lifted, going down again grips no more', () => {
  expect(grip(finger([0, 40], [0, -60], [0, 80]))).toEqual({
    count: 6,
    lifted: true
  })
})

test('a thumb that swings to the side on its way down still grips', () => {
  expect(grip(finger([30, 75]))).toEqual({ count: 10, lifted: false })
})

test('the whole stack is gripped before the finger runs out of screen, wherever on the stack it began', () => {
  for (let below = 25; below <= 90; below++) {
    const path = [
      { x: 40, y: LOWEST - below },
      { x: 40, y: LOWEST }
    ]
    expect(grip(path)).toEqual({ count: 10, lifted: false })
  }
})

test('there are never more than the stack has', () => {
  for (const chips of [1, 2, 3, 7])
    expect(grip(finger([0, 80]), chips).count).toBe(chips)
})
