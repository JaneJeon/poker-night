import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Room } from '../../src/room.ts'
import { moments } from '../../src/app/situations/moments.ts'
import {
  gestures,
  liftedChips,
  lookedAtCards
} from '../../src/app/state/glimpses.ts'
import { createTable } from '../../src/app/state/play.ts'
import { cardsIn } from '../../src/app/things/thing.ts'
import type { Glimpse } from '../../src/wire.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('unsaid.others-see-lifted: a lost release never becomes a lasting tell', () => {
  const table = createTable()
  const heard = gestures(table.store)
  const said = moments().get('your turn, nothing bet')!
  const who = said.players.find(p => p.id !== said.me && p.has[1])!.id
  const glimpse: Glimpse = {
    held: [0, 1, 0],
    no: said.hand!.no,
    n: said.hand!.n,
    v: said.v
  }
  const lifted = () => liftedChips(table.store.getState())
  heard.hear(said)
  table.hear(said)
  const things = table.store.getState().things

  heard.glimpse(who, glimpse)
  expect(lifted()).toHaveLength(1)
  expect(table.store.getState().things).toBe(things)
  vi.advanceTimersByTime(1000)
  heard.glimpse(who, glimpse) // renew while the chip is actually held
  vi.advanceTimersByTime(1000)
  expect(lifted()).toHaveLength(1)
  vi.advanceTimersByTime(800) // final release was lost
  expect(lifted()).toHaveLength(0)

  heard.glimpse(who, glimpse)
  heard.hear({ ...said, v: said.v + 1 }) // a card can be dealt with the same no and n
  expect(lifted()).toHaveLength(0)
  heard.glimpse(who, glimpse)
  expect(lifted()).toHaveLength(0) // late tell from the old version

  heard.hear(said)
  heard.glimpse(who, glimpse)
  expect(lifted()).toHaveLength(1)
  const away = {
    ...said,
    players: said.players.map(p => (p.id === who ? { ...p, on: false } : p))
  }
  heard.hear(away)
  expect(lifted()).toHaveLength(0)
  heard.glimpse(who, glimpse)
  expect(lifted()).toHaveLength(0)
})

test('peek.others-see-looking: only positions of the hidden cards come through, and their faces stay unknown', () => {
  const table = createTable()
  const heard = gestures(table.store)
  const said = moments().get('your turn, nothing bet')!
  const who = said.hand!.seats.find(s => s.id !== said.me && s.hidden === 2)!.id
  heard.hear(said)
  table.hear(said)
  const cards = cardsIn(table.store.getState().things, `hidden:${who}`)
  expect(cards.map(c => c.face)).toEqual([null, null])
  const glimpse: Glimpse = {
    lifts: [0, 1],
    no: said.hand!.no,
    n: said.hand!.n,
    v: said.v
  }
  heard.glimpse(who, glimpse)
  expect(lookedAtCards(table.store.getState())).toEqual(cards.map(c => c.id))
  expect(cardsIn(table.store.getState().things, `hidden:${who}`)).toEqual(cards)
  vi.advanceTimersByTime(1600)
  expect(lookedAtCards(table.store.getState())).toEqual([])
  heard.glimpse(who, glimpse)
  heard.hear({ ...said, v: said.v + 1 })
  expect(lookedAtCards(table.store.getState())).toEqual([])
})

test('a versioned legacy glimpse cannot be attached to another hand or turn', () => {
  const room = new Room()
  room.take('token', { t: 'sit', name: 'Guest' })
  const current = { t: 'hold', x: [0, 1, 0], no: 0, n: 0, v: room.t.v }
  expect(room.glance('token', current)).toMatchObject({
    held: { x: [0, 1, 0], no: 0, n: 0, v: room.t.v }
  })
  expect(room.glance('token', { ...current, no: 1 })).toBeNull()
  expect(room.glance('token', { ...current, n: 1 })).toBeNull()
  expect(room.glance('token', { ...current, v: room.t.v + 1 })).toBeNull()
})
