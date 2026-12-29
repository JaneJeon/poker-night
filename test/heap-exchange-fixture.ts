import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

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
    act('b', { k: 'call', c: [0, 1, 0] })
    E.nextCard(t)
    act('a', { k: 'raise', to: 7 })
    act('b', { k: 'call', c: [0, 1, 0] })
    act('c', { k: 'raise', to: 294 })
    return { room, token: 'b', id: 'b' }
  }
  act('b', { k: 'raise', to: 4 })
  act('c', { k: 'call', c: [0, 1, 0] })
  act('a', { k: 'call' })
  E.nextCard(t)
  act('c', { k: 'raise', to: 287 })
  act('a', { k: 'call' })
  room.take('b', { t: 'swap', with: 'pot', k: 1 })
  act('b', { k: 'raise', to: 292 })
  room.take('d', { t: 'sit', name: 'd' })
  return { room, token: 'd', id: room.playerOf.d }
}
