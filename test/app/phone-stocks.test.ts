import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import {
  CARD_HEIGHT,
  layoutFor,
  type Box
} from '../../src/app/layout/layout.ts'
import {
  cardSpot,
  chipSpot,
  spotOf,
  type Around
} from '../../src/app/layout/spot.ts'
import { thingUnder } from '../../src/app/layout/under.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { chipsIn } from '../../src/app/things/thing.ts'

const phones = [
  { width: 402, height: 681 },
  { width: 375, height: 647 },
  { width: 440, height: 728 },
  { width: 320, height: 516 }
]
const rest: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  raised: false
}
const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

test('stack.none-covered: the owner can reach the rear whites with four people on a phone', () => {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c', 'd']) E.sit(t, id, id)
  E.deal(t, () => 0, 0, 'a')
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  while (t.hand!.seats[t.hand!.turn].id !== 'a')
    E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'check' })
  E.act(t, 'a', { k: 'raise', to: 3, c: [0, 0, 3] })
  while (!t.hand!.over) E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'fold' })
  E.stackWinnings(t, 'a')
  E.deal(t, () => 0, 0, 'a')
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  const said = {
    ...E.view(t, 'a', () => true),
    me: 'a',
    deal: false,
    skipIn: {}
  }
  const table = createTable()
  table.hear(said)
  const s = table.store.getState()
  expect(E.player(t, 'a').has).toEqual([4, 8, 22])
  const top = chipsIn(s.things, 'stacks:a', 'white').find(c => c.spot === 21)!
  for (const screen of phones) {
    const layout = layoutFor(screen, ['a', 'b', 'c', 'd'])
    const box = spotOf(layout, top, aroundOf(s, top))
    const point = { x: box.x + box.width / 2, y: box.y + box.width * 0.31 }
    expect(thingUnder(layout, s.things, point, aroundOf(s, null))?.id).toBe(
      top.id
    )
    for (const n of [21, 29, 30]) {
      const rear = chipSpot(
        layout,
        { place: 'stacks:a', kind: 'white', spot: n },
        rest
      )
      expect(rear.y).toBeGreaterThan(
        layout.mine.open.y + layout.mine.open.size * CARD_HEIGHT
      )
    }
    expect(overlap(layout.mine.name, layout.mine.count)).toBe(0)
    expect(overlap(layout.mine.name, layout.mine.clothCount)).toBe(0)
    expect(overlap(layout.mine.name, layout.buttons)).toBe(0)
  }
  table.stop()
})

test('chip.moves-from-where-it-is: large physical paid piles fit between the third seat and the owner’s cards', () => {
  for (const mix of [
    [0, 0, 20],
    [0, 7, 30],
    [6, 6, 28],
    [4, 32, 80]
  ] as E.Chips[]) {
    for (const screen of phones) {
      const layout = layoutFor(screen, ['a', 'b', 'c', 'd'])
      const paid = (['black', 'red', 'white'] as const).flatMap((kind, i) =>
        Array.from({ length: mix[i] }, (_, spot) =>
          chipSpot(layout, { place: 'bet:a', kind, spot }, rest)
        )
      )
      const third = layout.seats.d
      expect(third.handName.y + third.handName.height).toBeLessThan(
        layout.mine.handName.y
      )
      expect(layout.mine.handName.y + layout.mine.handName.height).toBeLessThan(
        layout.mine.open.y - layout.mine.open.size * 0.16
      )
      for (const chip of paid) {
        expect(chip.width).toBe(layout.mine.stacks.size)
        expect(chip.y).toBeGreaterThan(third.count.y + third.count.height)
        expect(chip.y + chip.height).toBeLessThan(layout.mine.open.y)
      }
      const full = (['black', 'red', 'white'] as const).flatMap((kind, i) =>
        Array.from({ length: E.CASE[i] * 4 }, (_, spot) =>
          chipSpot(layout, { place: 'heap', kind, spot }, rest)
        )
      )
      for (const chip of full) {
        expect(chip.y).toBeGreaterThan(third.count.y + third.count.height)
        expect(chip.y + chip.height).toBeLessThan(layout.mine.open.y)
        expect(overlap(chip, layout.heapCount)).toBe(0)
        for (const p of paid) expect(overlap(chip, p)).toBe(0)
      }
      const deck = cardSpot(
        layout,
        { place: 'deck', spot: 51 },
        { ...rest, dealer: 'b', looseDeck: 51 }
      )
      expect(deck.y).toBeGreaterThan(layout.strip.height)
    }
  }
})
