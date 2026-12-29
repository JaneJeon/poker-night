import { expect, test } from 'vitest'
import { CASE } from '../../src/engine.ts'
import { CARD_HEIGHT, layoutFor } from '../../src/app/layout/layout.ts'
import { cardSpot, chipSpot, type Around } from '../../src/app/layout/spot.ts'

const rest: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  raised: false
}

test('deck.lies-with-dealer: the right laptop seat can hold the whole deck above its count', () => {
  for (const screen of [
    { width: 1470, height: 800 },
    { width: 1040, height: 728 },
    { width: 900, height: 560 }
  ]) {
    for (const people of [
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const dealer = people.at(-1)!
      const seat = layout.seats[dealer]
      for (const spot of [0, 51]) {
        const deck = cardSpot(
          layout,
          { place: 'deck', spot },
          {
            ...rest,
            dealer,
            looseDeck: 51
          }
        )
        expect(deck.x).toBeGreaterThan(0)
        expect(deck.x + deck.width).toBeLessThan(screen.width)
        expect(deck.y).toBeGreaterThan(0)
        expect(deck.y + deck.height).toBeLessThan(seat.count.y)
      }
    }
  }
})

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

test('stack.none-covered: one other seat can hold the four starting stocks', () => {
  const layout = layoutFor({ width: 402, height: 681 }, ['a', 'b', 'c', 'd'])
  const others = ['b', 'c', 'd']
  for (const [index, id] of others.entries()) {
    const seat = layout.seats[id]
    const chips = (['black', 'red', 'white'] as const).flatMap((kind, i) =>
      Array.from({ length: CASE[i] * 4 }, (_, spot) =>
        chipSpot(layout, { place: `stacks:${id}`, kind, spot }, rest)
      )
    )
    const previous = layout.seats[others[index - 1]]
    expect(Math.min(...chips.map(c => c.y))).toBeGreaterThan(
      previous ? previous.count.y + previous.count.height : layout.strip.height
    )
    expect(Math.max(...chips.map(c => c.y + c.height))).toBeLessThan(
      seat.name.y
    )
    expect(Math.max(...chips.map(c => c.x + c.width))).toBeLessThan(seat.bet.x)
  }
})

test('deck.lies-with-dealer: the other deck stays apart from the bet and cards when loose', () => {
  const layout = layoutFor({ width: 402, height: 681 }, ['a', 'b', 'c', 'd'])
  for (const id of ['b', 'c', 'd']) {
    const seat = layout.seats[id]
    const paid = chipSpot(
      layout,
      { place: `bet:${id}`, kind: 'white', spot: 0 },
      rest
    )
    const deck = cardSpot(
      layout,
      { place: 'deck', spot: 51 },
      {
        ...rest,
        dealer: id,
        looseDeck: 51
      }
    )
    expect(paid.x + paid.width).toBeLessThan(deck.x)
    expect(deck.x + deck.width + deck.width * 0.12).toBeLessThan(seat.hidden.x)
    expect(deck.y).toBeGreaterThan(layout.strip.y + layout.strip.height)
    expect(seat.word.x + seat.word.width).toBeLessThan(deck.x)
  }
})

test('table.phone-right-edge: the full card rows, deck and buttons share a margin', () => {
  for (const screen of [
    { width: 402, height: 681 },
    { width: 375, height: 647 },
    { width: 440, height: 728 }
  ]) {
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const right = layout.buttons.x + layout.buttons.width
      expect(layout.strip.x + layout.strip.width).toBeCloseTo(right)
      expect(layout.mine.deck.x + layout.mine.deck.size).toBeCloseTo(right)
      for (const id of people.slice(1)) {
        const seat = layout.seats[id]
        const last = cardSpot(layout, { place: `open:${id}`, spot: 3 }, rest)
        expect(last.x + last.width).toBeCloseTo(right)
        // The big face's top-left rank and suit fit within the first 28% of the card.
        expect(seat.open.step).toBeGreaterThan(seat.open.size * 0.28)
      }
    }
  }
})
