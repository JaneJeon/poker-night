import { describe, expect, test } from 'vitest'
import { Room } from '../src/room.ts'
import { returnRequest } from './return-proof.ts'
import * as E from '../src/engine.ts'
import assert from 'node:assert/strict'
const token = (r: Room, id: string) =>
  Object.keys(r.playerOf).find(k => r.playerOf[k] === id)!
const sit = (r: Room, name: string) => {
  r.take(name, { t: 'sit', name })
  r.heard[name + ' line'] = r.now
}
const next = (r: Room) => {
  const id = r.keeper()!
  r.take(token(r, id), { t: 'deal', v: r.t.v })
}
const act = (r: Room, move: E.Move) => {
  const h = r.t.hand!
  r.take(token(r, h.seats[h.turn].id), { t: 'act', no: h.no, n: h.n, move })
}
function setup(finished = true, early = false, swaps = 6, black = false) {
  const r = new Room(undefined, Date.now())
  for (const p of ['a', 'b', 'c']) sit(r, p)
  next(r)
  const h = r.t.hand!
  for (const s of h.seats)
    r.take(token(r, s.id), { t: 'pick', no: h.no, cards: s.down.slice(0, 2) })
  next(r)
  if (early) {
    act(r, { k: 'raise', to: 4, c: [0, 0, 4] })
    act(r, { k: 'raise', to: 19, c: [0, 0, 19] })
    while (!h.due) act(r, { k: 'call', c: [0, 0, 19 - h.seats[h.turn].bet] })
    next(r)
  } else {
    while (!h.due) act(r, { k: 'check' })
    next(r)
    const c: E.Chips = black ? [0, 8, 19] : [0, 0, 19]
    act(r, { k: 'raise', to: E.worth(c), c })
    while (!h.due) act(r, { k: 'call', c })
    next(r)
  }
  sit(r, 'd')
  if (black)
    for (let i = 0; i < 4; i++) r.take('d', { t: 'swap', k: 0, with: 'pot' })
  for (let i = 0; i < swaps; i++) r.take('d', { t: 'swap', k: 1, with: 'pot' })
  assert.deepEqual(
    E.player(r.t, r.playerOf.d).has,
    black ? [0, 28 - swaps, 20 + 10 * swaps] : [4, 8 - swaps, 20 + 10 * swaps]
  )
  const all: E.Chips = black ? [4, 0, 0] : [4, 8, 0]
  act(r, { k: 'raise', to: E.worth(all), c: all })
  act(r, { k: 'call', c: all })
  if (finished || early) act(r, { k: 'call', c: all })
  return r
}

describe('free.late-keeps-won-heap: change needed from a retained finished hand', () => {
  for (const route of ['remove', 'notme']) {
    test(
      route +
        ' collects the absent winner, keeps the award and funds the next antes',
      () => {
        const r = setup()
        const h = r.t.hand!
        const winner = h.over!.win
        const wt = token(r, winner)
        const loser = ['a', 'b', 'c'].find(n => n !== wt)!
        const d = r.playerOf.d
        const original = structuredClone(h.over)
        const seats = structuredClone(h.seats)
        const before = E.total(r.t)
        delete r.heard[wt + ' line']
        if (route === 'remove') delete r.heard['d line']
        const sender = route === 'remove' ? loser : 'd'
        r.take(sender, returnRequest(r, sender, route, d))
        expect(h.over).toEqual({ ...original, stacked: [winner] })
        expect(h.seats).toEqual(seats)
        expect(E.player(r.t, winner).has).toEqual([10, 32, 80])
        expect(E.plus(before, E.total(r.t), -1)).toEqual([6, 0, 0])
        expect(E.player(r.t, winner).chips).toBe(900)
        expect(E.paper(r.t).reduce((sum, p) => sum + p.net, 0)).toBe(0)
        const stored = new Room(
          { v: r.v, text: r.text(), heard: r.heard },
          r.now
        )
        expect(stored.t.hand).toEqual(h)
        sit(stored, 'e')
        stored.take('e', {
          t: 'lend',
          to: stored.playerOf[loser],
          c: [0, 1, 0]
        })
        next(stored)
        expect(stored.t.hand!.pot).toEqual([0, 0, 2])
        if (route === 'remove') {
          sit(r, 'd')
          expect(E.player(r.t, r.playerOf.d).chips).toBe(300)
          expect(E.paper(r.t).filter(p => p.name === 'd')).toHaveLength(1)
          expect(r.t.putAway).toHaveLength(0)
          // D can return without a new person or the winner coming back.
          r.take('d', { t: 'lend', to: r.playerOf[loser], c: [1, 0, 0] })
          next(r)
          expect(r.t.hand!.pot).toEqual([0, 0, 2])
        } else expect(r.t.putAway).toHaveLength(0)
      }
    )
    test(
      route + ' preserves enough white groups when ten whites would be left',
      () => {
        const r = setup(true, false, 5)
        const winner = r.t.hand!.over!.win
        const wt = token(r, winner)
        const loser = ['a', 'b', 'c'].find(n => n !== wt)!
        if (route === 'remove') delete r.heard['d line']
        const sender = route === 'remove' ? loser : 'd'
        r.take(sender, returnRequest(r, sender, route, r.playerOf.d))
        expect(r.t.hand!.over!.stacked).toContain(winner)
        expect(E.total(r.t)[2]).toBe(80)
        r.take(wt, { t: 'lend', to: r.playerOf[loser], c: [0, 1, 0] })
        next(r)
        expect(r.t.hand!.pot).toEqual([0, 0, 2])
      }
    )
    for (const black of [false, true])
      test(
        route +
          ' retains change for two ' +
          (black ? 'black' : 'red') +
          ' loans',
        () => {
          const r = setup(true, false, black ? 2 : 4, black)
          const winner = r.t.hand!.over!.win
          const wt = token(r, winner)
          const losers = ['a', 'b', 'c'].filter(n => n !== wt)
          if (route === 'remove') delete r.heard['d line']
          const sender = route === 'remove' ? losers[0] : 'd'
          r.take(sender, returnRequest(r, sender, route, r.playerOf.d))
          expect(r.t.hand!.over!.stacked).toContain(winner)
          const loan: E.Chips = black ? [1, 0, 0] : [0, 1, 0]
          for (const loser of losers)
            r.take(wt, { t: 'lend', to: r.playerOf[loser], c: loan })
          next(r)
          expect(r.t.hand!.pot).toEqual([0, 0, 3])
        }
      )
    test(
      route +
        ' before showdown uses only the loose heap and keeps the paid chip mix',
      () => {
        const r = setup(false, true)
        const h = r.t.hand!
        const paid = structuredClone(E.splitBets(h).side)
        const before = structuredClone(h)
        const d = r.playerOf.d
        if (route === 'remove') delete r.heard['d line']
        const sender = route === 'remove' ? 'a' : 'd'
        r.take(sender, returnRequest(r, sender, route, d))
        expect(E.splitBets(h).side).toEqual(paid)
        expect(h).toEqual({ ...before, pot: [12, 24, 60] })
        next(r)
        expect(h.over).toBeTruthy()
        expect(E.total(r.t)).toEqual([12, 24, 60])
      }
    )
  }
})

// A saved room can have fewer small chips than a new room. Use a balanced
// paper and play a real two-person hand from this inventory. It isolates the
// 50-small-chip condition from the separate 10-white condition.
function smallRoom(finished: boolean) {
  const r = new Room(undefined, 1000)
  for (const p of ['a', 'b', 'c']) sit(r, p)
  const mixes: E.Chips[] = [[8, 0, 10], [8, 0, 10], E.NONE]
  r.t.players.forEach((p, i) => {
    p.has = mixes[i]
    p.chips = E.worth(p.has)
  })
  r.t.putAway.push({ name: 'earlier', has: [7, 3, 0], lent: 0 })
  expect(E.paper(r.t).reduce((sum, p) => sum + p.net, 0)).toBe(0)
  next(r)
  const h = r.t.hand!
  for (const s of h.seats)
    r.take(token(r, s.id), { t: 'pick', no: h.no, cards: s.down.slice(0, 2) })
  next(r)
  while (!h.due) act(r, { k: 'check' })
  next(r)
  if (finished) {
    while (!h.due) act(r, { k: 'check' })
    next(r)
  }
  sit(r, 'd')
  act(r, { k: 'raise', to: 409, c: [8, 0, 9] })
  act(r, { k: 'call', c: [8, 0, 9] })
  return r
}
test('a finished heap is needed when only small-chip value is short', () => {
  const r = smallRoom(true)
  const h = r.t.hand!
  const win = h.over!.win
  const original = structuredClone(h.over)
  const before = E.total(r.t)
  expect(E.player(r.t, win).has).toEqual([16, 0, 20])
  expect(E.stacks(r.t, win)).toEqual(E.NONE)
  delete r.heard[token(r, win) + ' line']
  delete r.heard['d line']
  r.take('c', returnRequest(r, 'c', 'remove', r.playerOf.d))
  expect(h.over).toEqual({ ...original, stacked: [win] })
  expect(E.player(r.t, win).has).toEqual([10, 24, 80])
  expect(E.plus(before, E.total(r.t), -1)).toEqual([6, 0, 0])
  expect(E.paper(r.t).reduce((sum, p) => sum + p.net, 0)).toBe(0)
})

test('a real side pot leaves the unrelated smaller award on the table', () => {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c']) E.sit(t, id, id)
  const held: E.Chips[] = [
    [0, 0, 10],
    [8, 0, 10],
    [8, 0, 10]
  ]
  t.players.forEach((p, i) => {
    p.has = held[i]
    p.chips = E.worth(p.has)
  })
  t.putAway.push({ name: 'earlier', has: [7, 2, 0], lent: 0 })
  let seed = 2
  const rng: E.Rng = below => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = Math.imul(x ^ (x >>> 7), 61 | x) ^ x
    return ((x ^ (x >>> 14)) >>> 0) % below
  }
  E.deal(t, rng, 0, 'a')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  E.sit(t, 'd', 'd')
  // With the finite case this late entry receives the equivalent available mix.
  expect(E.player(t, 'd').has).toEqual([0, 25, 50])
  while (!h.over) {
    const id = h.seats[h.turn].id
    const p = E.player(t, id)
    if (h.high < p.chips) E.act(t, id, { k: 'raise', to: p.chips, c: p.has })
    else E.act(t, id, { k: 'call', c: p.has })
  }
  expect(h.over.got).toEqual({ a: [0, 0, 30], c: [16, 0, 0] })
  const original = structuredClone(h.over)
  E.leave(t, 'd')
  expect(h.over).toEqual({ ...original, stacked: ['c'] })
  expect(E.stacks(t, 'a')).toEqual(E.NONE)
  expect(E.player(t, 'a').has).toEqual([0, 0, 30])
  expect(E.player(t, 'c').has).toEqual([10, 25, 50])
  expect(E.paper(t).reduce((sum, p) => sum + p.net, 0)).toBe(0)
})
