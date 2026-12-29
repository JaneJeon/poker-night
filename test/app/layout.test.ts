import { expect, test } from 'vitest'
import { CARD_HEIGHT, layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, type Around } from '../../src/app/layout/spot.ts'

const rest: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  raised: false
}

// Winning 600 can make two full rows of chips, for either person.
test('stack.none-covered: both people can see two rows of chips on a phone', () => {
  const layout = layoutFor({ width: 402, height: 681 }, ['you', 'other'])
  const backRow = (who: string) =>
    chipSpot(layout, { place: `stacks:${who}`, kind: 'white', spot: 39 }, rest)
  expect(layout.mine.open.y + layout.mine.open.size * CARD_HEIGHT).toBeLessThan(
    backRow('you').y
  )
  const other = layout.seats.other
  expect(other.name.y + other.name.height).toBeLessThan(backRow('other').y)
  expect(other.open.y + other.open.size * CARD_HEIGHT).toBeLessThan(
    other.handName.y
  )
  expect(layout.mine.handName.y + layout.mine.handName.height).toBeLessThan(
    layout.mine.deck.y - 0.204 * layout.mine.deck.size
  )
})

test('pile.count: the heap number has space to the right of a full phone heap', () => {
  const layout = layoutFor({ width: 402, height: 681 }, ['a', 'b', 'c', 'd'])
  const chips = (['black', 'red', 'white'] as const).flatMap((kind, i) =>
    Array.from({ length: [16, 32, 80][i] }, (_, spot) =>
      chipSpot(layout, { place: 'heap', kind, spot }, rest)
    )
  )
  const right = Math.max(...chips.map(c => c.x + c.width))
  expect(layout.heapCount.x).toBeGreaterThan(right)
  expect(layout.heapCount.x + layout.heapCount.width).toBeLessThan(layout.width)
})

test('end.hand-is-named: shown phone hands have room for their own name', () => {
  for (const people of [
    ['a', 'b', 'c'],
    ['a', 'b', 'c', 'd']
  ]) {
    const layout = layoutFor({ width: 402, height: 681 }, people)
    const others = people.slice(1).map(id => layout.seats[id])
    const first = others[0]
    expect(first.open.y - first.open.size * 0.16).toBeGreaterThan(
      layout.strip.y + layout.strip.height
    )
    for (const [i, seat] of others.entries()) {
      expect(seat.open.y + seat.open.size * CARD_HEIGHT).toBeLessThan(
        seat.handName.y
      )
      const next = others[i + 1]
      expect(seat.handName.y + seat.handName.height).toBeLessThan(
        next ? next.open.y : layout.mine.handName.y
      )
    }
    expect(layout.mine.handName.y + layout.mine.handName.height).toBeLessThan(
      layout.mine.open.y - layout.mine.open.size * 0.16
    )
  }
})
