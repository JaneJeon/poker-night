import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments } from '../../src/app/situations/moments.ts'
import { gestures, liftedChips } from '../../src/app/state/glimpses.ts'
import { createTable } from '../../src/app/state/play.ts'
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
