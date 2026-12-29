import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { nextQuotedChange } from '../src/exchange.ts'
import { Room } from '../src/room.ts'
import { paidHeapRoom, capturedRoundOne } from './heap-exchange-fixture.ts'
import { roomWith } from './exchange-fixture.ts'

const cases = [
  {
    seed: 5529,
    side: { a: [0, 0, 7], b: [0, 0, 7], c: [4, 9, 4] },
    left: [0, 1, 2],
    after: [0, 0, 12],
    refund: {
      id: 'c',
      n: 287,
      c: [4, 8, 7],
      swaps: [],
      exchanges: [
        { after: 0, at: 'heap', with: 'pot', give: [0, 1, 0], get: [0, 0, 10] }
      ]
    }
  },
  {
    seed: 28824,
    side: { a: [4, 8, 7], b: [4, 7, 22], c: [4, 8, 7] },
    left: [0, 1, 5],
    after: [0, 0, 15],
    refund: { id: 'b', n: 5, c: [0, 0, 5], swaps: [] }
  }
] as const

const quote = (id: string, no: number, seq = 0) => ({
  t: 'exchange',
  from: id,
  seq,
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
      const seq = room.t.exchanges?.[id]?.seq ?? 0
      expect(room.view(token)).toMatchObject({ exchangeSeq: seq })
      expect(seq).toBe(seed === 5529 ? 1 : 0)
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
        room.take(token, { ...quote(id, h.no, seq), fromBets: true })
      ).toThrow('none')
      expect(room.text()).toBe(before)
      const message =
        kind === 'exchange'
          ? quote(id, h.no, seq)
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
      expect(restored.t.exchanges?.[id]).toEqual({
        id: kind === 'exchange' ? 'heap' : '',
        seq: seq + 1
      })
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
    room.take(token, quote(id, h.no, room.t.exchanges?.[id]?.seq ?? 0))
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
  expect(
    room.take(token, {
      ...quote(id, h.no, room.t.exchanges?.[id]?.seq ?? 0),
      with: 'a'
    })
  ).toBe(true)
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
  // The old writer accepted this impossible last-resort exchange. The new
  // writer refuses it, but must also be safe when reading the resulting save.
  const total = E.total(t)
  const before = room.text()
  expect(() => E.swap(t, me, 1, 'pot')).toThrow('none')
  expect(room.text()).toBe(before)
  const p = E.player(t, me)
  p.has = E.plus(E.plus(p.has, [0, 1, 0], -1), [0, 0, 10])
  p.chips = E.worth(p.has)
  h.pot = [0, 1, 1]
  // The same historical success had advanced the sequence before it was saved.
  E.recordExchange(t, me)
  expect(E.total(t)).toEqual(total)
  expect(E.splitBets(h).complete).toBe(false)
  expect(E.splitBets(h).left).toEqual([0, 1, 1])
  const saved = room.text()
  expect(room.view(me)).toMatchObject({ exchangeSeq: 1 })
  expect(() => room.take(me, { ...quote(me, h.no), seq: 1 })).toThrow('none')
  expect(() =>
    room.take(me, { t: 'swap', with: 'pot', k: 2, i: 'old' })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})

test('bet.spot-holds-what-was-bet: jointly fitting old mixes recover a complete allocation', () => {
  const room = capturedRoundOne()
  const t = room.t
  const h = t.hand!
  const before = room.text()
  const seen = E.splitBets(h)
  expect(seen).toEqual({
    left: [0, 0, 3],
    side: { '0': [3, 3, 2], '1': [3, 3, 3], '2': [0, 10, 42] },
    complete: true
  })
  expect(E.view(t, '1', () => true).hand!.seats.map(s => s.put)).toEqual(
    h.seats.map(s => seen.side[s.id])
  )
  expect(room.text()).toBe(before) // read only, including the old stored hints
  expect(E.needs(t, '2', 45, false)).toEqual({
    k: 1,
    who: 'pot',
    give: [0, 1, 0],
    get: [0, 0, 10],
    fromBets: true
  })
  const quote = {
    t: 'exchange',
    from: '2',
    seq: 0,
    with: 'pot',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: h.no,
    i: 'red'
  }
  expect(() => room.take('2', quote)).toThrow('none')
  expect(room.text()).toBe(before)
  expect(room.take('2', { ...quote, fromBets: true })).toBe(true)
  expect(E.splitBets(h)).toEqual({
    ...seen,
    side: { ...seen.side, '2': [0, 11, 32] }
  })
  room.take('2', { t: 'act', move: { k: 'raise', to: 187 }, no: h.no, n: h.n })
  expect(h.did).toMatchObject({
    k: 'raise',
    bet: 187,
    c: [0, 4, 5],
    back: E.NONE,
    put: [0, 15, 37]
  })
  expect(E.splitBets(h)).toEqual({
    ...seen,
    side: { ...seen.side, '2': [0, 15, 37] }
  })
  expect(E.total(t)).toEqual([12, 24, 60])
})

test('exchange.bet-spot-only-as-last-resort: explicit trade preserves a recovered complete split', () => {
  const room = capturedRoundOne()
  const t = room.t
  const h = t.hand!
  expect(E.changer(t, '2', 0)).toEqual({
    k: 0,
    who: 'pot',
    give: [1, 0, 0],
    get: [0, 5, 0],
    fromBets: true
  })
  const black = {
    t: 'exchange',
    from: '2',
    seq: 0,
    with: 'pot',
    c: [1, 0, 0],
    back: [0, 5, 0],
    no: h.no,
    i: 'black',
    fromBets: true
  }
  expect(room.take('2', black)).toBe(true)
  expect(E.splitBets(h).complete).toBe(true)
  expect(E.needs(t, '2', 45, false)).toEqual({
    k: 1,
    who: 'pot',
    give: [0, 1, 0],
    get: [0, 0, 10],
    fromBets: true
  })
  const red = { ...black, seq: 1, c: [0, 1, 0], back: [0, 0, 10], i: 'red' }
  expect(room.take('2', red)).toBe(true)
  expect(E.splitBets(h).complete).toBe(true)
  const saved = room.text()
  expect(room.take('2', red)).toBe(false)
  expect(() => room.take('2', black)).toThrow('late')
  expect(room.text()).toBe(saved)
  room.take('2', { t: 'act', move: { k: 'raise', to: 187 }, no: h.no, n: h.n })
  expect(h.did).toMatchObject({
    k: 'raise',
    bet: 187,
    c: [0, 4, 5],
    back: [0, 0, 0]
  })
  expect(E.total(t)).toEqual([12, 24, 60])
})

test('owe.short-of-a-colour: the sender can use the recovered real paid mix', () => {
  const room = capturedRoundOne()
  const t = room.t
  const h = t.hand!
  const me = '2'
  const preferred = E.needs(t, me, 45, false)
  const red = nextQuotedChange(
    E.player(t, me).has,
    preferred,
    E.view(t, me, () => true).changes
  )!
  expect(red).toEqual(preferred)
  expect(red).toMatchObject({
    k: 1,
    who: 'pot',
    give: [0, 1, 0],
    get: [0, 0, 10],
    fromBets: true
  })
  expect(
    room.take(me, {
      t: 'exchange',
      from: me,
      seq: 0,
      with: red.who,
      c: red.give,
      back: red.get,
      fromBets: true,
      no: h.no,
      i: 'red'
    })
  ).toBe(true)
  expect(E.exact(E.player(t, me).has, 45, false)).toEqual([0, 4, 5])
  expect(t.exchanges?.[me]).toEqual({ seq: 1, id: 'red' })
})

test('act.not-offered-if-impossible: an unsafe last-resort offer is no quoted exchange', () => {
  const { t } = capturedRoundOne(false)
  // Same aggregate worth, but no possible complete paid division. Do not
  // let an unknown remainder authorize a supposed loose or paid offer.
  t.hand!.pot = [10, 0, 10]
  expect(E.splitBets(t.hand!).complete).toBe(false)
  const id = '0'
  const choices = E.view(t, id, () => true).changes
  expect(choices[0]).toBeNull()
  expect(nextQuotedChange(E.player(t, id).has, choices[0], choices)).toBeNull()
})
