import { afterEach, expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { createTable } from '../../src/app/state/play.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { heard } from '../../src/app/sound/heard.ts'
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
  // The last cards of an already all-in hand do not produce another reveal sound.
  expect(state().contact).toBeNull()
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

function allInCall() {
  const table = E.newTable()
  for (const id of ['a', 'b']) E.sit(table, id, id)
  E.deal(table, dice(0), 0, 'a')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  const current = () => table.hand!.seats[table.hand!.turn].id
  E.nextCard(table)
  while (!table.hand!.due) E.act(table, current(), { k: 'check' })
  E.nextCard(table)
  if (current() === 'a') E.act(table, 'a', { k: 'check' })
  E.act(table, 'b', { k: 'raise', to: E.options(table, 'b')!.max })
  const before = saidTo('a', table)
  E.act(table, 'a', { k: 'call' })
  expect(table.hand!.faceUp).toBe(true)
  return { before, after: saidTo('a', table) }
}

for (const action of ['readable', 'mute', 'look away'] as const) {
  it(`sound.card-turns: all-in reveal is heard only on actual presentation (${action})`, () => {
    vi.useFakeTimers()
    const { before, after } = allInCall()
    const play = createTable()
    play.hear(before)
    const layout = layoutFor({ width: 402, height: 681 }, ['a', 'b'])
    const cardCuts: string[] = []
    const unsubscribe = play.store.subscribe((now, was) => {
      for (const sound of heard(was, now, layout, () => 0.5).filter(
        s => s.contact
      )) {
        expect(sound.knocks.every(k => k.recording === 'card')).toBe(true)
        cardCuts.push(...sound.things)
      }
    })
    play.hear(after)
    vi.runAllTimers()
    const state = play.store.getState()
    const reveal = state.reveal!
    expect(reveal.stage).toBe('turning')
    expect(reveal.cards).toHaveLength(4)
    expect(cardCuts).toEqual([])
    expect(state.contact).toBeNull()
    if (action === 'mute') play.mute()
    reveal.finish(action === 'look away' ? 'look away' : 'readable')
    reveal.finish('readable')
    vi.runAllTimers()
    expect(new Set(cardCuts)).toEqual(
      new Set(action === 'readable' ? reveal.cards : [])
    )
    expect(cardCuts).toHaveLength(action === 'readable' ? 4 : 0)
    play.hear(after, false)
    expect(cardCuts).toHaveLength(action === 'readable' ? 4 : 0)
    unsubscribe()
    play.stop()
  })
}
