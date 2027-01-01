import { expect, test } from 'vitest'
import { layoutFor, type Box } from '../../src/app/layout/layout.ts'
import { AT_REST, cardSpot, chipSpot } from '../../src/app/layout/spot.ts'

import { groundBox, placeUnder } from '../../src/app/layout/under.ts'
import { KINDS } from '../../src/app/things/thing.ts'

const over = (a: Box, b: Box) =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  )

const PHONE = { width: 402, height: 681 }
const screens = {
  phone: PHONE,
  laptop: { width: 1470, height: 800 },
  tallLaptop: { width: 1490, height: 1040 }
}

test('cloth.fixed-spots: your ground does not move when someone else sits down', () => {
  for (const screen of Object.values(screens)) {
    const one = layoutFor(screen, ['a'])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      expect(layout.mine).toEqual(one.mine)
      expect(layout.heap).toEqual(one.heap)
      expect(layout.heapCount).toEqual(one.heapCount)
    }
  }
})

test('round.shows-in-cards: the fan exposes each private back and public rank on a phone', () => {
  for (const screen of [
    PHONE,
    { width: 320, height: 568 },
    { width: 360, height: 640 },
    { width: 375, height: 553 }
  ])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const seat = layout.others.b
      for (const { open, hidden } of [
        { open: 2, hidden: 2 },
        { open: 3, hidden: 2 },
        { open: 4, hidden: 2 },
        { open: 4, hidden: 3 }
      ]) {
        const around = { ...AT_REST, row: { open, hidden, shown: false } }
        const backs = Array.from({ length: hidden }, (_, spot) =>
          cardSpot(layout, { place: 'hidden:b', spot }, around)
        )
        const faces = Array.from({ length: open }, (_, spot) =>
          cardSpot(layout, { place: 'open:b', spot }, around)
        )
        const row = [...backs, ...faces]
        for (let i = 0; i < hidden; i++)
          expect(row[i + 1].x - row[i].x).toBeGreaterThanOrEqual(
            seat.cards.size * 0.1 - 0.001
          )
        for (let i = hidden; i < row.length - 1; i++)
          expect(row[i + 1].x - row[i].x).toBeGreaterThanOrEqual(
            seat.cards.size * 0.26 - 0.001
          )
        expect(row[0].x).toBeGreaterThanOrEqual(
          seat.cards.x - seat.cards.width - 0.001
        )
      }
    }
})

test('face-up hands leave paid stacks visible until they join the heap', () => {
  for (const screen of [
    PHONE,
    { width: 320, height: 568 },
    { width: 375, height: 553 }
  ])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const seat = layout.others.b
      const row = { open: 4, hidden: 2, shown: true, paid: true }
      const cards = [
        ...Array.from({ length: 2 }, (_, spot) =>
          cardSpot(layout, { place: 'hidden:b', spot }, { ...AT_REST, row })
        ),
        ...Array.from({ length: 4 }, (_, spot) =>
          cardSpot(layout, { place: 'open:b', spot }, { ...AT_REST, row })
        )
      ]
      expect(cards[0].x).toBeGreaterThanOrEqual(
        seat.cards.x - seat.cards.width - 0.001
      )
      expect(cards[1].x - cards[0].x).toBeGreaterThanOrEqual(
        seat.cards.size * 0.22
      )
    }
})
test('end.hand-is-named: all seven shown cards expose their ranks and do not cover the won heap', () => {
  for (const screen of [
    PHONE,
    { width: 320, height: 568 },
    { width: 360, height: 640 },
    { width: 375, height: 553 }
  ])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const seat = layout.others.b
      const around = { ...AT_REST, row: { open: 4, hidden: 3, shown: true } }
      const cards = [
        ...Array.from({ length: 3 }, (_, spot) =>
          cardSpot(layout, { place: 'hidden:b', spot }, around)
        ),
        ...Array.from({ length: 4 }, (_, spot) =>
          cardSpot(layout, { place: 'open:b', spot }, around)
        )
      ]
      for (let i = 0; i < cards.length - 1; i++)
        expect(cards[i + 1].x - cards[i].x).toBeGreaterThanOrEqual(
          seat.cards.size * 0.26 - 0.001
        )
      for (const [kind, i] of KINDS.map((kind, i) => [kind, i] as const))
        for (let spot = 0; spot < [40, 40, 80][i]; spot++) {
          const chip = chipSpot(layout, { place: 'won:b', kind, spot }, AT_REST)
          expect(
            Math.max(...cards.map(c => over(chip, c)))
          ).toBeLessThanOrEqual(0.5)
        }
    }
})

test('others.as-big-as-the-room-allows: phone hands use the extra space with fewer people', () => {
  for (const screen of [
    PHONE,
    { width: 375, height: 553 },
    { width: 320, height: 568 }
  ]) {
    const four = layoutFor(screen, ['a', 'b', 'c', 'd']).others.b.cards.size
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c']
    ])
      expect(
        layoutFor(screen, people).others.b.cards.size
      ).toBeGreaterThanOrEqual(four)
  }
})

test('the phone deck and cards leave the corner open', () => {
  for (const screen of [
    PHONE,
    { width: 375, height: 553 },
    { width: 360, height: 640 },
    { width: 320, height: 568 },
    { width: 440, height: 728 }
  ])
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      const right = layout.strip.x + layout.strip.width
      const corner = { x: right - 44, y: 6, width: 44, height: 44 }
      for (const [dealer, seat] of Object.entries(layout.others)) {
        expect(seat.cards.x).toBeLessThanOrEqual(corner.x - 2)
        const loose = cardSpot(
          layout,
          { place: 'deck', spot: 51 },
          { ...AT_REST, dealer, looseDeck: 51 }
        )
        expect(loose.y).toBeGreaterThanOrEqual(corner.y + corner.height)
        expect(seat.deck.x + seat.deck.size).toBeCloseTo(right, 5)
      }
    }
})
test('others.as-big-as-the-room-allows: nothing on a phone is smaller than in the client before', () => {
  const { mine, others } = layoutFor(PHONE, ['a', 'b', 'c', 'd'])
  expect(mine.stacks.size).toBeGreaterThanOrEqual(50)
  expect(mine.bet.size).toBeGreaterThanOrEqual(32.9)
  expect(mine.open.size).toBeGreaterThanOrEqual(82.2)
  for (const seat of Object.values(others)) {
    expect(seat.stacks.size).toBeGreaterThanOrEqual(28.1)
    expect(seat.bet.size).toBeGreaterThanOrEqual(28.1)
    expect(seat.cards.size).toBeGreaterThanOrEqual(59.6)
    expect(seat.deck.size).toBeGreaterThanOrEqual(30)
  }
})

test('bet.one-column: every bet on a phone begins on the same line, with its word', () => {
  const { others, mine } = layoutFor(PHONE, ['a', 'b', 'c', 'd'])
  for (const seat of [...Object.values(others), mine]) {
    expect(seat.bet.x).toBeCloseTo(mine.bet.x, 5)
    expect(seat.word.x).toBeCloseTo(mine.bet.x, 5)
  }
})

test('cloth.apart-from-bet-spot: laid out chips and paid chips have different places', () => {
  for (const screen of Object.values(screens))
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      for (const [place, ground] of [
        ['cloth', layout.mine.cloth],
        ['bet:a', layout.mine.bet]
      ] as const) {
        const box = groundBox(ground)
        expect(
          placeUnder(layout, {
            x: box.x + box.width / 2,
            y: box.y + box.height / 2
          })
        ).toBe(place)
      }
      for (const [i, kind] of KINDS.entries())
        for (const spot of [0, 3, 12, [40, 40, 80][i]]) {
          const laid = chipSpot(layout, { place: 'cloth', kind, spot }, AT_REST)
          const lies = chipSpot(
            layout,
            { place: 'bet:a', kind, spot: 0 },
            AT_REST
          )
          expect(over(laid, lies)).toBeLessThanOrEqual(0)
          expect(laid.y).toBeGreaterThan(0)
          expect(laid.x + laid.width).toBeLessThan(screen.width)
        }
    }
})
