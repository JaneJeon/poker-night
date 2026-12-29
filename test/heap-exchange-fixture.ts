import assert from 'node:assert/strict'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { roomWith } from './exchange-fixture.ts'

// The real deals and decisions observed in the two release-review counterexamples.
function seeded(seed: number): E.Rng {
  return below => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) % below
  }
}

export function paidHeapRoom(seed: 5529 | 28824) {
  const room = new Room()
  const t = room.t
  for (const id of ['a', 'b', 'c']) {
    E.sit(t, id, id)
    room.playerOf[id] = id
  }
  E.deal(t, seeded(seed), Date.now(), 'a')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const act = (id: string, move: E.Move) =>
    room.take(id, { t: 'act', move, no: h.no, n: h.n })
  if (seed === 5529) {
    act('c', { k: 'raise', to: 3 })
    act('a', { k: 'call' })
    act('b', { k: 'call' })
    E.nextCard(t)
    room.take('b', { t: 'swap', with: 'pot', k: 1 })
    act('a', { k: 'raise', to: 7 })
    act('b', { k: 'call' })
    room.take('c', { t: 'swap', with: 'b', k: 2 })
    act('c', { k: 'raise', to: 294 })
    return { room, token: 'b', id: 'b' }
  }
  act('b', { k: 'raise', to: 4 })
  act('c', { k: 'call' })
  act('a', { k: 'call' })
  E.nextCard(t)
  room.take('c', { t: 'swap', with: 'pot', k: 1 })
  act('c', { k: 'raise', to: 287 })
  act('a', { k: 'call' })
  room.take('b', { t: 'swap', with: 'pot', k: 1 })
  act('b', { k: 'raise', to: 292 })
  room.take('d', { t: 'sit', name: 'd' })
  return { room, token: 'd', id: room.playerOf.d }
}

// Round 1, hand 3970 of the 20,000-hand seed. p775 has just changed a black.
// The older greedy split left two paid amounts unallocated. The current
// complete solver uses the jointly fitting actual chips before quoting.
export function capturedRoundOne(afterBlack = true) {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  assert.deepEqual(
    h.seats.map(s => s.id),
    ['0', '1', '2']
  )
  const holdings: E.Chips[] = [
    [1, 0, 3],
    [3, 1, 7],
    afterBlack ? [2, 7, 0] : [3, 2, 0]
  ]
  const puts: E.Chips[] = [
    [0, 15, 32],
    [0, 17, 13],
    [0, 14, 2]
  ]
  const amounts = [182, 183, 142]
  for (const [i, s] of h.seats.entries()) {
    Object.assign(E.player(t, s.id), {
      has: holdings[i],
      chips: E.worth(holdings[i])
    })
    Object.assign(s, { bet: amounts[i], paid: amounts[i] + 1, put: puts[i] })
  }
  Object.assign(h, {
    turn: 2,
    high: 183,
    pot: afterBlack ? [6, 16, 50] : [5, 21, 50]
  })
  assert.deepEqual(E.total(t), [12, 24, 60])
  return room
}
