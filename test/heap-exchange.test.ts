import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { paidHeapRoom } from './heap-exchange-fixture.ts'
import { roomWith } from './exchange-fixture.ts'

const cases = [
  {
    seed: 5529,
    side: { a: [0, 0, 7], b: [0, 0, 7], c: [4, 9, 4] },
    left: [0, 1, 2],
    after: [0, 0, 12],
    refund: { id: 'c', n: 287, c: [4, 8, 7], swaps: [] }
  },
  {
    seed: 28824,
    side: { a: [4, 8, 7], b: [4, 7, 22], c: [4, 8, 7] },
    left: [0, 1, 5],
    after: [0, 0, 15],
    refund: { id: 'b', n: 5, c: [0, 0, 5], swaps: [] }
  }
] as const

const quote = (id: string, no: number) => ({
  t: 'exchange',
  from: id,
  seq: 0,
  with: 'pot',
  c: [0, 0, 10],
  back: [0, 1, 0],
  no,
  i: 'heap'
})

for (const { seed, side, left, after, refund } of cases) {
  test.each(['swap', 'exchange'])(
    `exchange.from-real-chips: seed ${seed} %s keeps the actual paid mixes`,
    kind => {
      const { room, token, id } = paidHeapRoom(seed)
      const h = room.t.hand!
      const total = E.total(room.t)
      expect(E.splitBets(h)).toEqual({ left, complete: true, side })
      if (seed === 5529) expect(E.stacks(room.t, 'a')[1]).toBe(8)
      else
        expect(
          room.t.players
            .filter(p => p.id !== id)
            .every(p => E.stacks(room.t, p.id)[1] === 0)
        ).toBe(true)
      const before = room.text()
      // A genuine loose quote cannot be silently converted to a bet-funded offer.
      expect(() =>
        room.take(token, { ...quote(id, h.no), fromBets: true })
      ).toThrow('none')
      expect(room.text()).toBe(before)
      const message =
        kind === 'exchange'
          ? quote(id, h.no)
          : { t: 'swap', with: 'pot', k: 2, i: 'heap' }
      const own = E.player(room.t, id).has
      const news = room.t.news!.n
      expect(room.take(token, message)).toBe(true)
      expect(E.splitBets(h)).toEqual({ left: after, complete: true, side })
      expect(h.seats.map(s => s.put)).toEqual([side.a, side.b, side.c])
      expect(E.player(room.t, id).has).toEqual(
        E.plus(E.plus(own, [0, 0, 10], -1), [0, 1, 0])
      )
      expect(room.t.news).toMatchObject({
        n: news + 1,
        c: [0, 0, 10],
        back: [0, 1, 0]
      })
      expect(E.total(room.t)).toEqual(total)
      const text = room.text()
      const restored = new Room({ text, v: 2, heard: {} })
      expect(E.splitBets(restored.t.hand!)).toEqual({
        left: after,
        complete: true,
        side
      })
      expect(restored.take(token, message)).toBe(false)
      expect(restored.text()).toBe(text)
      expect(restored.t.exchanges?.[id]).toEqual(
        kind === 'exchange' ? { id: 'heap', seq: 1 } : undefined
      )
      // When everyone facing the raise folds, refund the correct unmatched amount.
      const end = restored.t.hand!
      while (E.playing(restored.t) && !end.due)
        restored.take(end.seats[end.turn].id, {
          t: 'act',
          move: { k: 'fold' },
          no: end.no,
          n: end.n
        })
      expect(end.back).toEqual(refund)
      expect(end.over).not.toBeNull()
      expect(E.total(restored.t)).toEqual(total)
      expect(E.paper(restored.t).reduce((sum, p) => sum + p.net, 0)).toBe(0)
    }
  )
  test(`exchange.from-real-chips: seed ${seed} joins the reserved bets on the next card`, () => {
    const { room, id, token } = paidHeapRoom(seed)
    const t = room.t
    const h = t.hand!
    const total = E.total(t)
    room.take(token, quote(id, h.no))
    while (E.playing(t) && !h.due)
      room.take(h.seats[h.turn].id, {
        t: 'act',
        move: { k: 'call' },
        no: h.no,
        n: h.n
      })
    expect(h.due).toBe(true)
    E.nextCard(t)
    expect(h.seats.every(s => s.bet === 0)).toBe(true)
    expect(h.seats.map(s => s.put)).toEqual([E.NONE, E.NONE, E.NONE])
    expect(E.splitBets(h)).toEqual({ left: h.pot, complete: true, side: {} })
    expect(E.total(t)).toEqual(total)
  })
}

test('exchange.from-real-chips: a player-to-player exchange does not rewrite the paid spots', () => {
  const { room, token, id } = paidHeapRoom(5529)
  const h = room.t.hand!
  const before = E.splitBets(h)
  const put = h.seats.map(s => s.put)
  expect(room.take(token, { ...quote(id, h.no), with: 'a' })).toBe(true)
  expect(E.splitBets(h)).toEqual(before)
  expect(h.seats.map(s => s.put)).toEqual(put)
})

test('exchange.not-possible-goes-back: an incomplete old allocation cannot authorize ordinary loose change', () => {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const a = turn()
  E.act(t, a, { k: 'raise', to: 4 })
  const b = turn()
  E.act(t, b, { k: 'call' })
  const me = turn()
  E.swap(t, a, 2, me)
  E.swap(t, b, 2, me)
  // A previously accepted legacy last-resort swap can leave the paid spots unrepresentable.
  expect(E.swap(t, me, 1, 'pot').fromBets).toBe(true)
  expect(E.splitBets(h).complete).toBe(false)
  expect(E.splitBets(h).left).toEqual([0, 1, 1])
  const saved = room.text()
  expect(() => room.take(me, quote(me, h.no))).toThrow('none')
  expect(() =>
    room.take(me, { t: 'swap', with: 'pot', k: 2, i: 'old' })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})
