import { afterEach, expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { AT_REST, cardSpot, type Spot } from '../../src/app/layout/spot.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { createTable } from '../../src/app/state/play.ts'
import { cardsIn, free, isCard } from '../../src/app/things/thing.ts'
import { dice, saidTo } from './evening.ts'

const people = ['a', 'b', 'c', 'd']

function aTable() {
  const table = E.newTable()
  for (const id of people) E.sit(table, id, id)
  return table
}

function finished(withFoldedCards = false) {
  const table = aTable()
  E.deal(table, dice(42), 0, people[0])
  for (const s of table.hand!.seats) E.pick(table, s.id, s.down.slice(0, 2))
  while (!table.hand!.over) {
    if (table.hand!.due) {
      E.nextCard(table)
      continue
    }
    const { id } = table.hand!.seats[table.hand!.turn]
    E.act(table, id, { k: withFoldedCards && id === 'b' ? 'fold' : 'check' })
  }
  return table
}
afterEach(() => vi.useRealTimers())

for (const folded of [false, true]) {
  it(`card.returns-separately: ${folded ? 'folded and shown' : 'shown'} cards join the unchanged deck before the next deal`, () => {
    vi.useFakeTimers()
    const table = finished(folded)
    const play = createTable()
    play.hear(saidTo('a', table))
    const state = () => play.store.getState()
    const original = state().things
    const deck = cardsIn(original, 'deck')
    const returning = original.filter(isCard).filter(c => c.place !== 'deck')
    const used = deck.map(c => c.spot)
    const deckOrder = [
      ...deck,
      ...returning.map((c, i) => ({
        ...c,
        spot: free(used, returning.length)[i]
      }))
    ]
      .sort((a, b) => a.spot - b.spot)
      .map(c => c.id)
    const ids = original.map(t => t.id)
    E.deal(table, dice(50), 0, table.dealer)
    play.hear(saidTo('a', table))

    expect(cardsIn(state().things, 'deck')).toEqual(deck)
    expect(cardsIn(state().things, 'return').map(c => c.id)).toEqual(
      returning.map(c => c.id)
    )
    expect(cardsIn(state().things, 'return').every(c => !c.up)).toBe(true)
    expect(state().things.map(t => t.id)).toEqual(ids)
    expect(state().quiet).toBe(true)
    vi.advanceTimersByTime(420)
    expect(state().trips.size).toBe(0)
    expect(state().reveal?.stage).toBe('gathered')
    vi.advanceTimersByTime(1200)
    expect(cardsIn(state().things, 'return')).toHaveLength(returning.length)
    state().reveal!.finish('readable')
    vi.advanceTimersByTime(149)
    expect(cardsIn(state().things, 'return')).toHaveLength(returning.length)
    vi.advanceTimersByTime(1)
    expect(cardsIn(state().things, 'return')).toHaveLength(0)
    expect(cardsIn(state().things, 'deck').map(c => c.id)).toEqual(deckOrder)
    expect(
      cardsIn(state().things, 'deck').every(c => c.face === null && !c.up)
    ).toBe(true)
    expect(state().trips.size).toBe(returning.length)
    vi.advanceTimersByTime(319)
    expect(cardsIn(state().things, 'deck')).toHaveLength(52)
    vi.advanceTimersByTime(1200)
    expect(state().reveal?.stage).toBe('joined')
    expect(cardsIn(state().things, 'deck')).toHaveLength(52)
    state().reveal!.finish('readable')
    vi.runAllTimers()
    expect(state().things.map(t => t.id)).toEqual(ids)
    expect(cardsIn(state().things, 'deck').map(c => c.id)).toEqual(
      deckOrder.slice(0, 36)
    )
    expect(state().quiet).toBe(false)
  })
}

it('card.returns-separately: the deck travels to a different dealer before the returned cards join it', () => {
  const table = finished()
  const previous = saidTo('a', table)
  const dealer = previous.dealer === 'a' ? 'b' : 'a'
  E.deal(table, dice(50), 0, dealer)
  const sequence = steps(previous, saidTo('a', table))
  expect(sequence.slice(0, 3).map(s => [s.act, s.table.dealer])).toEqual([
    ['tidy', previous.dealer],
    ['deck', dealer],
    ['return', dealer]
  ])
})

it('card.returns-separately: the first deal has no returned cards', () => {
  const table = aTable()
  const before = saidTo('a', table)
  E.deal(table, dice(42), 0, 'a')
  expect(steps(before, saidTo('a', table)).map(s => s.act)).not.toContain(
    'return'
  )
})

for (const interrupt of ['reset', 'catch up'] as const) {
  it(`card.returns-separately: ${interrupt} discards the staged return and does not replay it`, () => {
    vi.useFakeTimers()
    const table = finished(true)
    const play = createTable()
    play.hear(saidTo('a', table))
    E.deal(table, dice(50), 0, table.dealer)
    const next = saidTo('a', table)
    play.hear(next)
    expect(
      cardsIn(play.store.getState().things, 'return').length
    ).toBeGreaterThan(0)
    if (interrupt === 'reset') play.hear(saidTo('a', aTable()))
    else play.hear(next, false)
    const settled = play.store.getState()
    expect(cardsIn(settled.things, 'return')).toHaveLength(0)
    expect(cardsIn(settled.things, 'deck')).toHaveLength(
      interrupt === 'reset' ? 52 : 36
    )
    expect(settled.snap).toBe(true)
    expect(settled.trips.size).toBe(0)
    vi.runAllTimers()
    expect(play.store.getState()).toBe(settled)
  })
}

function bounds({ x, y, width, height, turn = 0 }: Spot) {
  const angle = (turn * Math.PI) / 180
  const wide =
    Math.abs(width * Math.cos(angle)) + Math.abs(height * Math.sin(angle))
  const high =
    Math.abs(width * Math.sin(angle)) + Math.abs(height * Math.cos(angle))
  return {
    x: x + (width - wide) / 2,
    y: y + (height - high) / 2,
    width: wide,
    height: high
  }
}
function overlaps(a: ReturnType<typeof bounds>, b: ReturnType<typeof bounds>) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  )
}

it('card.returns-separately: the crosswise pile lies apart from any dealer on both layouts', () => {
  for (const screen of [
    { width: 402, height: 681 },
    { width: 1470, height: 800 }
  ]) {
    for (const n of [2, 3, 4]) {
      const layout = layoutFor(screen, people.slice(0, n))
      for (const dealer of people.slice(0, n)) {
        const around = { ...AT_REST, dealer }
        const deck = [0, 51].map(spot =>
          bounds(cardSpot(layout, { place: 'deck', spot }, around))
        )
        for (let spot = 0; spot < n * 7; spot++) {
          const pile = bounds(
            cardSpot(layout, { place: 'return', spot }, around)
          )
          expect(pile.width).toBeGreaterThan(pile.height)
          expect(pile.x).toBeGreaterThan(0)
          expect(pile.y).toBeGreaterThan(0)
          expect(pile.x + pile.width).toBeLessThan(screen.width)
          expect(pile.y + pile.height).toBeLessThan(screen.height)
          expect(deck.every(card => !overlaps(pile, card))).toBe(true)
        }
      }
    }
  }
})
