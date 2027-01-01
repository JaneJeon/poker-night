import { afterEach, expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { createTable } from '../../src/app/state/play.ts'
import { dice, saidTo } from './evening.ts'

function lastCard() {
  const table = E.newTable()
  for (const id of ['a', 'b']) {
    E.sit(table, id, id)
    const player = E.player(table, id)
    player.has = [0, 0, 1]
    player.chips = 1
  }
  E.deal(table, dice(0), 0, 'a')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  E.nextCard(table)
  const before = saidTo('a', table)
  E.nextCard(table)
  return { before, after: saidTo('a', table) }
}

afterEach(() => vi.useRealTimers())

it('end.read-before-chips: the reading interval waits for the actual shown faces', () => {
  vi.useFakeTimers()
  const { before, after } = lastCard()
  const play = createTable()
  play.hear(before)
  play.hear(after)
  vi.runAllTimers()
  const state = () => play.store.getState()
  const reveal = state().reveal!
  expect(reveal.cards).toHaveLength(14)
  expect(reveal.stage).toBe('turning')
  expect(state().quiet).toBe(true)
  expect(state().table?.hand?.over?.got).toEqual({})
  vi.advanceTimersByTime(10000)
  expect(state().reveal).toBe(reveal)
  reveal.finish('readable')
  const marking = state().reveal!
  expect(marking.stage).toBe('marking')
  vi.advanceTimersByTime(10000)
  expect(state().reveal).toBe(marking)
  expect(state().table?.hand?.over?.got).toEqual({})
  marking.finish('readable')
  expect(state().reveal).toBeNull()
  vi.advanceTimersByTime(2199)
  expect(state().table?.hand?.over?.got).toEqual({})
  vi.advanceTimersByTime(1)
  expect(state().table?.hand?.over?.got).toEqual({ b: [0, 0, 2] })
  vi.runAllTimers()
  expect(state().quiet).toBe(false)
})

for (const stage of ['turning', 'marking'] as const) {
  it(`back.no-replay: looking away while ${stage} discards the remaining steps`, () => {
    vi.useFakeTimers()
    const { before, after } = lastCard()
    const play = createTable()
    play.hear(before)
    play.hear(after)
    vi.runAllTimers()
    const turn = play.store.getState().reveal!
    if (stage === 'marking') turn.finish('readable')
    const reveal = play.store.getState().reveal!
    expect(reveal.stage).toBe(stage)
    reveal.finish('look away')
    const state = play.store.getState()
    expect(state.reveal).toBeNull()
    expect(state.snap).toBe(true)
    expect(state.table).toEqual(after)
    expect(state.trips.size).toBe(0)
    reveal.finish('readable')
    vi.runAllTimers()
    expect(play.store.getState()).toBe(state)
  })
}
