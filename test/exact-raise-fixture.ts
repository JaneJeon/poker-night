import * as E from '../src/engine.ts'
import { roomWith } from './exchange-fixture.ts'

/** Redistributed three-player table. A raise can open a new source of change. */
export function exactRaiseFixture() {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  const [first, me, other] = [0, 1, 2].map(
    offset => h.seats[(h.turn + offset) % 3].id
  )
  const mixes: E.Chips[] = [
    [4, 2, 16],
    [1, 19, 28],
    [7, 3, 13]
  ]
  for (const [i, id] of [first, me, other].entries()) {
    Object.assign(E.player(t, id), { has: mixes[i], chips: E.worth(mixes[i]) })
  }
  room.take(first, { t: 'act', move: { k: 'raise', to: 3 }, no: h.no, n: h.n })
  return { room, table: t, me, first, other }
}
