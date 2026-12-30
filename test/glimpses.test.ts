import { expect, test } from 'vitest'
import { Glimpses } from '../src/glimpses.ts'
import { NONE, type Chips } from '../src/engine.ts'

const player = (id: string) => ({ id, on: true, has: [4, 8, 20] as Chips })
const table = () => ({
  me: 'observer',
  v: 3,
  news: { n: 1 },
  players: [player('a'), player('b'), player('observer')],
  hand: {
    no: 1,
    n: 2,
    street: 1,
    over: false,
    faceUp: false,
    seats: [
      { id: 'a', folded: false, hidden: 2 },
      { id: 'b', folded: false, hidden: 2 }
    ]
  }
})
const hold = (id: string, x: Chips) => ({
  id,
  x,
  no: 1,
  n: 2,
  street: 1,
  v: 3,
  atNews: 1
})
const look = (id: string, i: number[]) => ({
  id,
  i,
  no: 1,
  n: 2,
  street: 1,
  v: 3
})

test('unsaid.others-see-lifted: each player can hold and release independently', () => {
  const seen = new Glimpses()
  const t = table()
  expect(seen.hold(hold('a', [1, 0, 0]), t, 0)).toBe(true)
  expect(seen.hold(hold('b', [0, 1, 0]), t, 100)).toBe(true)
  expect(seen.held('a', t, 100)).toEqual([1, 0, 0])
  expect(seen.held('b', t, 100)).toEqual([0, 1, 0])
  expect(seen.hold(hold('a', NONE), t, 200)).toBe(true)
  expect(seen.held('a', t, 200)).toEqual(NONE)
  expect(seen.held('b', t, 200)).toEqual([0, 1, 0])
  expect(seen.hold(hold('b', [0, 1, 0]), t, 1200)).toBe(false)
  expect(seen.held('b', t, 1601)).toEqual([0, 1, 0])
  expect(seen.held('b', t, 2700)).toEqual(NONE)
})

test('peek.others-see-looking: positions expire separately from held chips and each other', () => {
  const seen = new Glimpses()
  const t = table()
  seen.look(look('a', [0, 1]), t, 0)
  seen.look(look('b', [0]), t, 400)
  seen.hold(hold('a', [0, 0, 1]), t, 400)
  expect(seen.looking('a', t, 401)).toEqual([0, 1])
  expect(seen.looking('b', t, 401)).toEqual([0])
  expect(seen.looking('a', t, 1500)).toEqual([])
  expect(seen.held('a', t, 1500)).toEqual([0, 0, 1])
  expect(seen.looking('b', t, 1500)).toEqual([0])
  seen.look(look('b', []), t, 1600)
  expect(seen.looking('b', t, 1600)).toEqual([])
  seen.clear()
  expect(seen.held('a', t, 1600)).toEqual(NONE)
})

test('gestures from older decisions, chip changes and away players cannot reappear', () => {
  const seen = new Glimpses()
  const t = table()
  seen.hold(hold('a', [1, 0, 0]), t, 0)
  seen.look(look('b', [0]), t, 0)
  const next = table()
  next.hand.n++
  next.v++
  seen.update(t, next, 100)
  expect(seen.held('a', t, 100)).toEqual(NONE) // even a paced drawing of the old decision
  expect(seen.looking('b', t, 100)).toEqual([])
  expect(seen.hold(hold('a', [1, 0, 0]), next, 100)).toBe(false)
  expect(seen.look(look('b', [0]), next, 100)).toBe(false)
  seen.hold(hold('a', [1, 0, 0]), t, 200)
  const exchanged = table()
  exchanged.news.n++
  exchanged.players[0].has[1]--
  seen.update(t, exchanged, 201)
  expect(seen.held('a', exchanged, 201)).toEqual([1, 0, 0])
  expect(seen.hold(hold('a', [1, 0, 0]), exchanged, 202)).toBe(false)
  const changed = table()
  changed.news.n = 3
  changed.players[0].has[0]--
  seen.update(exchanged, changed, 203)
  expect(seen.held('a', changed, 203)).toEqual(NONE)
  seen.look(look('b', [0]), t, 300)
  const away = table()
  away.players[1].on = false
  seen.update(t, away, 400)
  expect(seen.looking('b', t, 400)).toEqual([])
  expect(seen.look(look('b', [0]), away, 500)).toBe(false)
  expect(seen.looking('b', table(), 600)).toEqual([])
})

test('a hold before the first deal is allowed and a folded or open hand cannot show a peek', () => {
  const seen = new Glimpses()
  const t = table()
  const waiting = { ...t, hand: null }
  seen.hold({ id: 'a', x: [1, 0, 0], no: 0, n: 0 }, waiting, 0)
  expect(seen.held('a', waiting, 100)).toEqual([1, 0, 0])
  seen.update(waiting, t, 100)
  expect(seen.held('a', waiting, 101)).toEqual(NONE)
  seen.look(look('a', [0, 1]), t, 200)
  t.hand.seats[0].folded = true
  expect(seen.looking('a', t, 201)).toEqual([])
  t.hand.seats[0].folded = false
  t.hand.faceUp = true
  expect(seen.looking('a', t, 201)).toEqual([])
})

test('an expiry crossed during drawing still schedules the next draw', () => {
  const seen = new Glimpses()
  const t = table()
  seen.hold(hold('a', [1, 0, 0]), t, 0)
  seen.expire(1499)
  expect(seen.held('a', t, 1499)).toEqual([1, 0, 0])
  expect(seen.nextExpiry()).toBe(1500)
  seen.expire(1501)
  expect(seen.held('a', t, 1501)).toEqual(NONE)
  expect(seen.nextExpiry()).toBe(Infinity)
})
