import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { carry } from '../src/bot.ts'
import { roomWith } from './exchange-fixture.ts'

function begun() {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (id: string, move: E.Move) =>
    room.take(id, { t: 'act', move, no: h.no, n: h.n })
  const a = turn()
  act(a, { k: 'raise', to: 4 })
  const b = turn()
  act(b, { k: 'raise', to: 14, c: [0, 0, 14] })
  const c = turn()
  act(c, { k: 'call', c: [0, 0, 14] })
  expect(turn()).toBe(a)
  return { room, t, h, a, b, c, act }
}

for (const kind of ['legacy', 'quote']) {
  test(`exchange.from-real-chips: ${kind} paid-spot exchange stays put after another raise`, () => {
    const { room, t, h, a, b, c, act } = begun()
    const total = E.total(t)
    const before = E.splitBets(h)
    const quote = E.changer(t, a, 1)!
    expect(quote).toMatchObject({ who: 'pot', fromBets: true, get: [0, 0, 10] })
    expect(
      room.take(
        a,
        kind === 'legacy'
          ? { t: 'swap', k: 1, with: 'pot' }
          : {
              t: 'exchange',
              from: a,
              seq: 0,
              with: 'pot',
              c: quote.give,
              back: quote.get,
              no: h.no,
              i: 'paid',
              fromBets: true
            }
      )
    ).toBe(true)
    const traded = E.splitBets(h)
    const changed = [b, c].filter(id => traded.side[id][1] === 1)
    expect(changed).toHaveLength(1)
    const untouched = [b, c].filter(id => !changed.includes(id))[0]
    expect(traded.side[changed[0]]).toEqual([0, 1, 4])
    expect(traded.side[untouched]).toEqual(before.side[untouched])
    expect(traded.left).toEqual(before.left)
    act(a, { k: 'raise', to: 24, c: [0, 0, 20] })
    const raised = E.splitBets(h)
    expect(raised).toEqual({
      complete: true,
      left: traded.left,
      side: { ...traded.side, [a]: [0, 0, 24] }
    })
    const restored = new Room({ text: room.text(), v: 2, heard: {} })
    expect(E.splitBets(restored.t.hand!)).toEqual(raised)
    act(b, { k: 'call', c: [0, 1, 0] })
    act(c, { k: 'call', c: [0, 1, 0] })
    expect(h.due).toBe(true)
    E.nextCard(t)
    expect(E.splitBets(h)).toEqual({ complete: true, left: h.pot, side: {} })
    expect(E.total(t)).toEqual(total)
  })
}

test('bet.spot-holds-what-was-bet: a complete old display keeps the same mix during the next exact payment', () => {
  const { t, h, a, b, c, act } = begun()
  E.swap(t, a, 1, 'pot')
  // The older writer kept both original white bets after the exchange.
  // This is a historical representation, not a coherent saved partition.
  for (const id of [b, c]) h.seats.find(s => s.id === id)!.put = [0, 0, 14]
  const before = E.splitBets(h)
  expect(before.complete).toBe(true)
  act(a, { k: 'raise', to: 24, c: [0, 0, 20] })
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: before.left,
    side: { ...before.side, [a]: [0, 0, 24] }
  })
  expect(h.seats.map(s => s.put)).toEqual(
    h.seats.map(s => E.splitBets(h).side[s.id])
  )
})

test('bet.round1-limits: a larger exact raise can permit change that a smaller one prevents', () => {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const [c, a, b] = [0, 1, 2].map(n => h.seats[(h.turn + n) % 3].id)
  // Three redistributed starting stacks, with the original chip inventory.
  const mixes: E.Chips[] = [
    [4, 2, 16],
    [1, 19, 28],
    [7, 3, 13]
  ]
  for (const [i, id] of [c, a, b].entries()) {
    const p = E.player(t, id)
    p.has = mixes[i]
    p.chips = E.worth(p.has)
  }
  const total = E.total(t)
  expect(total).toEqual([12, 24, 60])
  room.take(c, { t: 'act', move: { k: 'raise', to: 3 }, no: h.no, n: h.n })
  const before = room.text()
  const picture = E.view(t, a, () => true)
  for (const [price, allowed] of [
    [186, true],
    [188, false],
    [199, false],
    [200, true]
  ] as const) {
    const chips = E.exact(E.player(t, a).has, price, false)!
    expect(E.raiseCanBeCalled(t, a, chips)).toBe(allowed)
    expect(E.raiseCanBeCalled(picture, a, chips)).toBe(allowed)
  }
  // Practice uses the same exact-price check when carrying out a chosen raise.
  expect(carry(t, a, { k: 'raise', to: 188 })).toEqual({
    move: { k: 'raise', to: 186, c: [0, 18, 6] },
    change: null
  })
  expect(carry(t, a, { k: 'raise', to: 200 })).toEqual({
    move: { k: 'raise', to: 200, c: [0, 19, 10] },
    change: null
  })
  expect(room.text()).toBe(before)
  for (const c of [undefined, [0, 18, 8]]) {
    expect(() =>
      room.take(a, {
        t: 'act',
        move: { k: 'raise', to: 188, c },
        no: h.no,
        n: h.n
      })
    ).toThrow('change')
    expect(room.text()).toBe(before)
  }
  for (const [wanted, accepted, folded] of [
    [188, 186, true],
    [200, 200, true],
    [200, 200, false]
  ] as const) {
    const replay = new Room({ text: before, v: 2, heard: {} })
    const end = replay.t.hand!
    const act = (id: string, move: E.Move) =>
      replay.take(id, { t: 'act', move, no: end.no, n: end.n })
    const bot = carry(replay.t, a, { k: 'raise', to: wanted })
    expect(bot.change).toBeNull()
    act(a, bot.move)
    expect(end.high).toBe(accepted)
    for (const id of [b, c]) {
      if (folded && id === b) {
        act(id, { k: 'fold' })
        continue
      }
      for (let count = 0; ; count++) {
        expect(count).toBeLessThan(8)
        const owes = E.owes(replay.t, id)!
        if (owes.c) {
          expect(owes.c[0]).toBe(0)
          act(id, { k: 'call', c: owes.c })
          break
        }
        const change = owes.change!
        expect(change).not.toBeNull()
        expect(
          replay.take(id, { t: 'swap', k: change.k, with: change.who })
        ).toBe(true)
      }
    }
    expect(end.due).toBe(true)
    expect(end.seats.find(s => s.id === c)!.bet).toBe(accepted)
    expect(E.splitBets(end).left).toEqual([0, 0, 3])
    expect(E.total(replay.t)).toEqual(total)
    E.nextCard(replay.t)
    expect(E.splitBets(end)).toEqual({
      complete: true,
      left: end.pot,
      side: {}
    })
  }
})

test('exchange.both-halves-before: a still possible paid-spot quote keeps its mix', () => {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const [a, b, c] = h.seats
  Object.assign(a, { bet: 50, paid: 51, put: [0, 5, 0] })
  Object.assign(b, { bet: 50, paid: 51, put: [0, 4, 10] })
  Object.assign(h, { street: 2, high: 50, pot: [0, 9, 13] })
  for (const s of [a, b, c]) {
    const p = E.player(t, s.id)
    p.has = [1, 1, 1]
    p.chips = E.worth(p.has)
  }
  const total = E.total(t)
  expect(E.changer(t, c.id, 0)).toMatchObject({
    who: 'pot',
    fromBets: true,
    get: [0, 5, 0]
  })
  const before = room.text()
  expect(() =>
    room.take(c.id, {
      t: 'exchange',
      from: c.id,
      seq: 0,
      with: 'pot',
      c: [1, 0, 0],
      back: [0, 2, 30],
      no: h.no,
      i: 'missing-paid-mix',
      fromBets: true
    })
  ).toThrow('none')
  expect(room.text()).toBe(before)
  expect(
    room.take(c.id, {
      t: 'exchange',
      from: c.id,
      seq: 0,
      with: 'pot',
      c: [1, 0, 0],
      back: [0, 4, 10],
      no: h.no,
      i: 'different-paid',
      fromBets: true
    })
  ).toBe(true)
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 0, 3],
    side: { [a.id]: [0, 5, 0], [b.id]: [1, 0, 0] }
  })
  expect(E.total(t)).toEqual(total)
})

function oldPaidRoom(amounts: [number, number], pot: E.Chips) {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const [a, b, c] = h.seats
  for (const [i, s] of [a, b].entries())
    Object.assign(s, {
      bet: amounts[i],
      paid: amounts[i] + 1,
      put: [0, 0, amounts[i]],
      acted: true
    })
  Object.assign(h, { street: 2, high: Math.max(...amounts), turn: 2, pot })
  return { room, t, h, a, b, c }
}

test('bet.spot-holds-what-was-bet: old impossible paid mixes do not become a false loose heap', () => {
  const { room, t, h, c } = oldPaidRoom([4, 4], [0, 1, 1])
  const total = E.total(t)
  expect(E.splitBets(h).complete).toBe(false)
  expect(
    room.take(c.id, {
      t: 'act',
      move: { k: 'call', c: [0, 0, 4] },
      no: h.no,
      n: h.n
    })
  ).toBe(true)
  expect(c.put).toBeUndefined()
  expect(h.did?.put).toBeUndefined()
  expect(E.splitBets(h).complete).toBe(false)
  expect(h.due).toBe(true)
  E.nextCard(t)
  expect(E.splitBets(h)).toEqual({ complete: true, left: h.pot, side: {} })
  expect(E.total(t)).toEqual(total)
})

test('bet.spot-holds-what-was-bet: exact payment can restore a coherent old allocation', () => {
  const { room, t, h, c } = oldPaidRoom([4, 14], [0, 2, 1])
  const total = E.total(t)
  expect(E.splitBets(h).complete).toBe(false)
  expect(
    room.take(c.id, {
      t: 'act',
      move: { k: 'call', c: [0, 0, 14] },
      no: h.no,
      n: h.n
    })
  ).toBe(true)
  const paid = E.splitBets(h)
  expect(paid.complete).toBe(true)
  expect(h.seats.map(s => s.put)).toEqual(h.seats.map(s => paid.side[s.id]))
  expect(E.total(t)).toEqual(total)
})

test('bet.round1-limits: impossible old paid mixes cannot authorize another optional raise', () => {
  const { room, t, h, c } = oldPaidRoom([4, 14], [0, 2, 1])
  h.street = 1
  const before = room.text()
  expect(E.raiseCanBeCalled(t, c.id, [0, 1, 5])).toBe(false)
  expect(room.text()).toBe(before)
  expect(E.raiseCanBeCalled(t, c.id, [1, 0, 0])).toBe(false)
  expect(E.raiseCanBeCalled(t, 'missing', [0, 1, 5])).toBe(false)
  expect(E.raiseCanBeCalled(t, c.id, [0, 0, 4])).toBe(false)
})

test('an uncountable old unmatched amount preserves its numeric return until the next card', () => {
  const { room, t, h, a, b, c } = oldPaidRoom([5, 4], [0, 1, 2])
  E.player(t, b.id).has = E.NONE
  E.player(t, b.id).chips = 0
  const total = E.total(t)
  expect(E.splitBets(h).complete).toBe(false)
  expect(
    room.take(c.id, { t: 'act', move: { k: 'fold' }, no: h.no, n: h.n })
  ).toBe(true)
  expect(h.due).toBe(true)
  expect(h.back).toEqual({ id: a.id, n: 1, c: [0, 0, 1], swaps: [] })
  expect(a.put).toBeUndefined()
  expect(E.total(t)).toEqual(total)
  E.nextCard(t)
  expect(E.splitBets(h)).toEqual({ complete: true, left: h.pot, side: {} })
})

test('the smallest too-big chip can return change from a loose mix', () => {
  expect(E.pays([0, 1, 0], 4, [0, 0, 10])).toEqual({
    c: [0, 1, 0],
    back: [0, 0, 6]
  })
})

test('old allocation recovery keeps jointly fitting stored preferences', () => {
  const { h, b, c } = oldPaidRoom([10, 50], [1, 5, 12])
  const a = h.seats[0]
  a.put = [0, 1, 0]
  b.put = [0, 4, 10]
  Object.assign(c, { bet: 5, paid: 6, put: [0, 0, 5] })
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 4, 7],
    side: { [a.id]: [0, 1, 0], [b.id]: [1, 0, 0], [c.id]: [0, 0, 5] }
  })
})

test('old paid amounts can be impossible despite enough total value', () => {
  const { h, c } = oldPaidRoom([50, 50], [1, 6, 0])
  Object.assign(c, { bet: 6, paid: 7, put: [0, 0, 6] })
  expect(E.splitBets(h).complete).toBe(false)
  h.pot = E.NONE
  expect(E.splitBets(h).complete).toBe(false)
})
