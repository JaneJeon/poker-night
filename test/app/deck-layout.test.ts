import { expect, test } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { AT_REST, cardSpot } from '../../src/app/layout/spot.ts'

const LAPTOP = { width: 1470, height: 800 }
const TALL_LAPTOP = { width: 1490, height: 1040 }

// The deck is the same physical object, even when it moves to another dealer.
test('the laptop deck keeps its size at every seat and fits even when loose', () => {
  for (const screen of [LAPTOP, TALL_LAPTOP])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      for (const dealer of people) {
        const card = cardSpot(
          layout,
          { place: 'deck', spot: 51 },
          { ...AT_REST, dealer, looseDeck: 51 }
        )
        expect(card.width).toBe(layout.mine.deck.size)
        expect(card.x).toBeGreaterThanOrEqual(0)
        expect(card.y).toBeGreaterThanOrEqual(0)
        expect(card.x + card.width).toBeLessThanOrEqual(screen.width)
        expect(card.y + card.height).toBeLessThanOrEqual(screen.height)
      }
    }
})
