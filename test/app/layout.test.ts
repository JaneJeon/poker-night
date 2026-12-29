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
