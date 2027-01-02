import { expect, it } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import {
  AT_REST,
  besideHeap,
  chipSpot,
  COUNT
} from '../../src/app/layout/spot.ts'
import { textWidth } from '../../src/app/layout/text.ts'
import type { Chips } from '../../src/engine.ts'
const people = ['me', '~0', '~1', '~2']

it('heap.number-is-the-heap: the pile count yields to the grip', () => {
  for (const [width, height] of [
    [320, 568],
    [393, 725],
    [1280, 800]
  ]) {
    const l = layoutFor({ width, height }, people)
    for (const n of [4, 28, 80]) {
      const pile = Array.from({ length: n }, (_, spot) => ({
        is: 'chip' as const,
        kind: 'white' as const,
        id: 'white' + spot,
        place: 'heap' as const,
        spot,
        from: null
      }))
      for (const x of [
        l.heap.x,
        l.heap.x + l.heap.size,
        l.heap.x + l.heap.size * 1.7
      ]) {
        const fingers = {
          x,
          y: l.heap.y,
          chips: [0, 1, 2] as Chips,
          together: [0, 0, 1] as Chips
        }
        const label = besideHeap(l, pile, fingers)
        const held = chipSpot(
          l,
          { place: 'fingers', kind: 'white', spot: 0 },
          { ...AT_REST, fingers }
        )
        expect(held.x + held.width / 2).toBeCloseTo(x, 4)
        expect(label.x).toBeGreaterThanOrEqual(0)
        expect(label.x + label.room).toBeLessThanOrEqual(width)
        expect(
          held.x >=
            label.x + textWidth(String(n), l.heapCount.height * COUNT) ||
            held.x + held.width <= label.x ||
            label.y + l.heapCount.height <= held.y
        ).toBe(true)
      }
    }
  }
})
