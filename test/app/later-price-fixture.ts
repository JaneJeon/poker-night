import { expect } from 'vitest'
import * as E from '../../src/engine.ts'
import { Room } from '../../src/room.ts'
import { roomWith } from '../exchange-fixture.ts'

export function beforeThirdRaise() {
  const room = roomWith([2, 5, 32], [4, 18, 8], [0, 4, 8], [8, 7, 10])
  const t = room.t
  const [giver, needs, raiser, first] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, giver)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn]?.id
  const act = (id: string, move: E.Move) =>
    room.take(id, { t: 'act', move, no: h.no, n: h.n })
  while (!h.due) act(turn(), { k: 'check' })
  E.nextCard(t)
  while (turn() !== giver) act(turn(), { k: 'check' })
  act(giver, { k: 'raise', to: 1, c: [0, 0, 1] })
  while (!h.due) act(turn(), { k: 'call', c: [0, 0, 1] })
  E.nextCard(t)
  while (turn() !== needs) act(turn(), { k: 'check' })
  act(needs, { k: 'raise', to: 6, c: [0, 0, 6] })
  expect(turn()).toBe(raiser)
  expect(room.take(raiser, { t: 'swap', with: giver, k: 1 })).toBe(true)
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 0, 8],
    side: { [needs]: [0, 0, 6] }
  })
  return { room, t, h, giver, needs, raiser, first }
}
export function oldRaisedNine() {
  const { room, t, h, giver, needs, raiser, first } = beforeThirdRaise()
  // This exact nine-white price was accepted by the deployed writer. The
  // current ordinary-path guard rejects it, so restore its recorded state.
  const p = E.player(t, raiser)
  const s = h.seats.find(s => s.id === raiser)!
  p.has = E.plus(p.has, [0, 0, 9], -1)
  p.chips = E.worth(p.has)
  h.pot = E.plus(h.pot, [0, 0, 9])
  s.bet = 9
  s.paid += 9
  s.put = [0, 0, 9]
  s.acted = true
  s.last = { k: 'raise', n: 9, allin: false }
  h.high = 9
  h.by = raiser
  h.turn = h.seats.findIndex(s => s.id === first)
  h.n++
  h.did = {
    ...s.last,
    id: raiser,
    bet: 9,
    c: [0, 0, 9],
    back: E.NONE,
    put: [0, 0, 9]
  }
  const loaded = new Room({ text: room.text(), v: 2, heard: {} })
  expect(loaded.take(first, { t: 'swap', with: giver, k: 1 })).toBe(true)
  return { loaded, giver, needs, raiser, first }
}
