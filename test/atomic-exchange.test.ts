import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { planExchange } from '../src/exchange.ts'
import { roomWith } from './exchange-fixture.ts'

test('exchange.both-halves-before: stale two-swap quote delivers its exact chips once', () => {
  const room = roomWith([1, 8, 0], [0, 5, 20], [0, 0, 10])
  const give: E.Chips = [1, 0, 0]
  const quote = planExchange(
    give,
    E.stacks(room.t, '1'),
    E.stacks(room.t, '0')
  )!
  expect(quote).toEqual({ get: [0, 4, 10], by: [0, 1] })
  const total = E.total(room.t)
  room.take('2', { t: 'swap', k: 2, with: '1' })
  expect(E.stacks(room.t, '1')).toEqual([0, 4, 30])
  const n = room.t.news!.n
  const message = {
    t: 'exchange',
    from: '0',
    seq: 0,
    with: '1',
    c: give,
    back: quote.get,
    no: null,
    i: 'quoted'
  }
  expect(room.take('0', message)).toBe(true)
  expect(room.t.players.map(p => p.has)).toEqual([
    [0, 12, 10],
    [1, 0, 20],
    [0, 1, 0]
  ])
  expect(room.t.news).toEqual({
    n: n + 1,
    k: 'swap',
    who: '0',
    to: '1',
    c: give,
    back: quote.get,
    source: { k0: 1 },
    recipientSource: { r0: 4, w2: 10 }
  })
  expect(E.total(room.t)).toEqual(total)
  const saved = room.text()
  expect(room.take('0', message)).toBe(false)
  expect(room.text()).toBe(saved)
})

test('exchange.not-possible-goes-back: impossible stale quote leaves the room untouched', () => {
  const room = roomWith([1, 8, 0], [0, 5, 20], [0, 0, 20])
  const give: E.Chips = [1, 0, 0]
  const quote = planExchange(
    give,
    E.stacks(room.t, '1'),
    E.stacks(room.t, '0')
  )!
  room.take('2', { t: 'swap', k: 2, with: '1' })
  room.take('2', { t: 'swap', k: 2, with: '1' })
  expect(E.stacks(room.t, '1')).toEqual([0, 3, 40])
  const saved = room.text()
  expect(() =>
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '1',
      c: give,
      back: quote.get,
      no: null,
      i: 'quoted'
    })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})

test.each([
  { c: [] },
  { c: [1, 0, 0, 0] },
  { c: [1, -1, 0] },
  { c: [1, 0.5, 0] },
  { c: ['1', 0, 0] },
  { c: [11, 0, 0], back: [0, 0, 550] },
  { back: [0, 4, 11] },
  { back: [0, 4, 10.5] },
  { back: [1, 0, 0] },
  { back: [0, 3, 20] },
  { with: null },
  { with: '0' },
  { with: 'gone' },
  { fromWon: 1 },
  { fromWon: true },
  { fromBets: true },
  { no: 1 },
  { from: null },
  { from: '1' },
  { seq: null },
  { seq: -1 },
  { seq: 0.5 },
  { seq: 1 },
  { seq: Number.MAX_SAFE_INTEGER },
  { i: null },
  { i: 'x'.repeat(41) }
])('exchange rejects malformed or unavailable offers: %j', invalid => {
  const room = roomWith([1, 8, 0], [0, 5, 20])
  const saved = room.text()
  expect(() =>
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '1',
      c: [1, 0, 0],
      back: [0, 4, 10],
      no: null,
      i: 'quoted',
      ...invalid
    })
  ).toThrow(E.Nope)
  expect(room.text()).toBe(saved)
})

test('exchange.both-halves-before: an existing stack ranks by visible chips while winnings lie nearby', () => {
  const room = roomWith([1, 4, 11], [1, 4, 11], [0, 5, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  E.act(t, turn(), { k: 'raise', to: 4, c: [0, 0, 4] })
  E.act(t, turn(), { k: 'call', c: [0, 0, 4] })
  E.nextCard(t)
  E.act(t, turn(), { k: 'raise', to: 6, c: [0, 0, 6] })
  E.act(t, turn(), { k: 'call', c: [0, 0, 6] })
  E.nextCard(t)
  while (!h.over) E.act(t, turn(), { k: 'check' })
  const id = h.over.win
  const got = h.over.got[id]
  expect(got).toEqual([0, 0, 22])
  const c: E.Chips = [1, 0, 0]
  expect(E.stacks(t, id)).toEqual([1, 4, 0])
  expect(planExchange(c, E.stacks(t, '2'), E.player(t, id).has)?.get).toEqual([
    0, 5, 0
  ])
  const back = planExchange(c, E.stacks(t, '2'), E.stacks(t, id))!.get
  expect(back).toEqual([0, 4, 10])
  room.take(id, {
    t: 'exchange',
    from: id,
    seq: 0,
    with: '2',
    c,
    back,
    no: h.no,
    i: 'quoted'
  })
  expect(E.stacks(t, id)).toEqual([0, 8, 10])
  expect(h.over.stacked).toBeUndefined()
  expect(h.over.got[id]).toEqual(got)
})

test('exchange.both-halves-before: a change in the preferred mix does not change a legal quote', () => {
  const room = roomWith([1, 0, 10], [0, 5, 20], [0, 1, 0])
  const c: E.Chips = [1, 0, 0]
  const back = planExchange(
    c,
    E.stacks(room.t, '1'),
    E.stacks(room.t, '0')
  )!.get
  expect(back).toEqual([0, 5, 0])
  room.take('2', { t: 'swap', k: 1, with: '0' })
  expect(
    planExchange(c, E.stacks(room.t, '1'), E.stacks(room.t, '0'))?.get
  ).toEqual([0, 4, 10])
  room.take('0', {
    t: 'exchange',
    from: '0',
    seq: 0,
    with: '1',
    c,
    back,
    no: null,
    i: 'quoted'
  })
  expect(room.t.news!.back).toEqual(back)
})

test('exchange.not-possible-goes-back: a stale one-swap quote cannot return another mix', () => {
  const room = roomWith([1, 8, 0], [0, 4, 20], [0, 0, 10])
  const c: E.Chips = [1, 0, 0]
  const quote = planExchange(c, E.stacks(room.t, '1'), E.stacks(room.t, '0'))!
  expect(quote.by).toEqual([0])
  room.take('2', { t: 'swap', k: 2, with: '1' })
  const saved = room.text()
  expect(() =>
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '1',
      c,
      back: quote.get,
      no: null,
      i: 'quoted'
    })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})

test('exchange.not-possible-goes-back: a red bundle cannot be partly exchanged', () => {
  const room = roomWith([0, 2, 0], [0, 0, 20], [0, 1, 0])
  const c: E.Chips = [0, 2, 0]
  const back = planExchange(
    c,
    E.stacks(room.t, '1'),
    E.stacks(room.t, '0')
  )!.get
  room.take('2', { t: 'swap', k: 1, with: '1' })
  const saved = room.text()
  expect(() =>
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '1',
      c,
      back,
      no: null,
      i: 'quoted'
    })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})

test('exchange.bet-spot-only-as-last-resort: a quote cannot consume a paid bet', () => {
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
  expect(h.pot).toEqual([0, 0, 11])
  expect(E.changer(t, me, 1)).toBeNull()
  expect(E.view(t, me, () => true).changes[1]).toBeNull()
  const saved = room.text()
  const quote = {
    t: 'exchange',
    from: me,
    seq: 0,
    with: 'pot',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: h.no,
    i: 'quoted'
  }
  expect(() => room.take(me, quote)).toThrow('none')
  expect(() => room.take(me, { ...quote, fromBets: true })).toThrow('none')
  expect(room.text()).toBe(saved)
})

test('exchange.bet-spot-only-as-last-resort: a bet-funded quote preserves both paid amounts', () => {
  const room = roomWith([4, 8, 11], [4, 8, 11], [4, 8, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  // Put the players who will bet ten in the first two positions for round 2.
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due) E.act(t, turn(), { k: 'check' })
  E.nextCard(t)
  const a = turn()
  E.act(t, a, { k: 'raise', to: 10, c: [0, 0, 10] })
  const b = turn()
  E.act(t, b, { k: 'call', c: [0, 0, 10] })
  const me = turn()
  expect(h.pot).toEqual([0, 0, 23])
  expect(E.changer(t, me, 1)).toMatchObject({ who: 'pot', fromBets: true })
  const quote = {
    t: 'exchange',
    from: me,
    seq: 0,
    with: 'pot',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: h.no,
    i: 'quoted'
  }
  const saved = room.text()
  expect(() => room.take(me, quote)).toThrow('none')
  expect(room.text()).toBe(saved)
  const bets = h.seats.map(s => s.bet)
  expect(room.take(me, { ...quote, fromBets: true })).toBe(true)
  expect(h.seats.map(s => s.bet)).toEqual(bets)
  expect(h.pot).toEqual([0, 1, 13])
  const paid = E.splitBets(h)
  expect(paid.complete).toBe(true)
  expect(paid.left).toEqual([0, 0, 3])
  expect(paid.side[a] === undefined || E.worth(paid.side[a])).toBe(10)
  expect(paid.side[b] === undefined || E.worth(paid.side[b])).toBe(10)
  expect([paid.side[a], paid.side[b]].sort()).toEqual([
    [0, 0, 10],
    [0, 1, 0]
  ])
  expect(h.seats.map(s => s.put)).toEqual(
    h.seats.map(s => paid.side[s.id] ?? E.NONE)
  )
})
