import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { roomWith } from './exchange-fixture.ts'

// A previous writer accepted these exact prices before the ordinary-reply
// guard existed. Restore its recorded paid state when the new writer declines.
function recordedRaise(room: Room, amount: number, c: E.Chips) {
  const t = room.t
  const h = t.hand!
  const s = h.seats[h.turn]
  const id = s.id
  const message = {
    t: 'act',
    move: { k: 'raise', to: amount, c },
    no: h.no,
    n: h.n
  }
  if (E.raiseCanBeCalled(t, id, c)) {
    expect(room.take(id, message)).toBe(true)
    return
  }
  const before = room.text()
  expect(() => room.take(id, message)).toThrow('change')
  expect(room.text()).toBe(before)
  const p = E.player(t, id)
  const n = amount - s.bet
  expect(E.worth(c)).toBe(n)
  p.has = E.plus(p.has, c, -1)
  p.chips = E.worth(p.has)
  h.pot = E.plus(h.pot, c)
  s.bet = amount
  s.paid += n
  s.put = E.plus(s.put ?? E.NONE, c)
  s.acted = true
  s.gone = false
  s.last = { k: h.high ? 'raise' : 'bet', n: amount, allin: !p.chips }
  h.high = amount
  h.by = id
  h.n++
  h.did = { ...s.last, id, bet: amount, c, back: E.NONE, put: s.put }
  for (let i = 1; i <= h.seats.length; i++) {
    const at = (h.turn + i) % h.seats.length
    const o = h.seats[at]
    if (
      !o.folded &&
      E.player(t, o.id).chips > 0 &&
      (!o.acted || o.bet < h.high)
    ) {
      h.turn = at
      return
    }
  }
  throw Error('recorded fixture must still have a reply')
}

test('last-resort unmatched refund gathers only the other fully matched spot', () => {
  const room = roomWith([4, 9, 12], [4, 8, 18])
  const t = room.t
  const [a, b] = t.players.map(p => p.id)
  const total = E.total(t)
  E.deal(t, () => 0, 0, a)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  act({ k: 'raise', to: 3, c: [0, 0, 3] })
  act({ k: 'call', c: [0, 0, 3] })
  E.nextCard(t)
  while (turn() !== b) act({ k: 'check' })
  recordedRaise(room, 9, [0, 0, 9])
  recordedRaise(room, 28, [0, 2, 8])
  expect(E.player(t, a).has[2]).toBe(0)
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 0, 8],
    side: { [a]: [0, 2, 8], [b]: [0, 0, 9] }
  })
  act({ k: 'fold' })
  expect(h.back).toEqual({
    id: a,
    n: 19,
    c: [0, 1, 9],
    swaps: [],
    gathered: [{ id: b, c: [0, 0, 9] }],
    exchanges: [
      { after: 0, at: 'heap', with: 'pot', give: [0, 1, 0], get: [0, 0, 10] }
    ]
  })
  expect(h.seats.map(s => [s.id, s.bet, s.paid, s.put])).toEqual([
    [a, 9, 13, [0, 0, 9]],
    [b, 0, 13, E.NONE]
  ])
  expect(h.over?.gain).toEqual({ [a]: 26 })
  expect(h.over?.got).toEqual({ [a]: [0, 1, 16] })
  expect(E.total(t)).toEqual(total)
})

for (const count of [1, 2]) {
  test(`last-resort refund gathers exactly ${count} fully matched spot${count === 1 ? '' : 's'} and preserves both side pots`, () => {
    const mixes: E.Chips[] =
      count === 1
        ? [
            [8, 18, 9],
            [8, 18, 11],
            [0, 0, 12],
            [0, 0, 8]
          ]
        : [
            [8, 18, 7],
            [8, 18, 6],
            [0, 0, 10],
            [0, 0, 8]
          ]
    const room = roomWith(...mixes)
    const t = room.t
    const [d, a, b, c] = t.players.map(p => p.id)
    const total = E.total(t)
    E.deal(t, () => 0, 0, d)
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const turn = () => h.seats[h.turn].id
    const act = (move: E.Move) =>
      room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
    act({ k: 'raise', to: 2, c: [0, 0, 2] })
    while (!h.due) act({ k: 'call', c: [0, 0, 2] })
    E.nextCard(t)
    room.take(d, { t: 'swap', with: 'pot', k: 1 })
    expect(h.pot).toEqual([0, 1, 2])
    while (turn() !== d) act({ k: 'check' })
    const price = count === 1 ? 9 : 7
    const raised = count === 1 ? 28 : 23
    recordedRaise(room, price, [0, 0, price])
    recordedRaise(room, raised, [0, 2, raised - 20])
    act({ k: 'call', c: [0, 0, price] })
    act({ k: 'call', c: [0, 0, 5] })
    const before = E.splitBets(h)
    const paidBefore = h.seats.map(s => [s.id, s.paid])
    const message = {
      t: 'act',
      move: { k: 'fold' },
      no: h.no,
      n: h.n,
      i: 'gather-fold'
    }
    expect(room.take(d, message)).toBe(true)
    expect(h.due).toBe(true)
    expect(h.faceUp).toBe(true)
    const back = h.back!
    const gathered = count === 1 ? [d] : [d, b]
    expect(back.gathered).toEqual(
      gathered.map(id => ({ id, c: before.side[id] }))
    )
    expect(back.exchanges).toEqual([
      { after: 0, at: 'heap', with: 'pot', give: [0, 1, 0], get: [0, 0, 10] }
    ])
    expect(back.n).toBe(raised - price)
    expect(back.c).toEqual([0, 1, raised - price - 10])
    expect(E.splitBets(h)).toEqual({
      complete: true,
      left: count === 1 ? [0, 2, 1] : [0, 2, 6],
      side: {
        [a]: [0, 0, price],
        ...(count === 1 ? { [b]: [0, 0, price] } : {}),
        [c]: [0, 0, 5]
      }
    })
    expect(h.seats.map(s => [s.id, s.paid])).toEqual(
      paidBefore.map(([id, paid]) => [
        id,
        id === a ? Number(paid) - back.n : paid
      ])
    )
    for (const id of gathered) {
      const seat = h.seats.find(s => s.id === id)!
      expect(seat.bet).toBe(0)
      expect(seat.put).toEqual(E.NONE)
    }
    for (const id of [d, a, b, c])
      expect(E.view(t, id, () => true).pay).toBeNull()
    const saved = room.text()
    const restored = new Room({ text: saved, v: 2, heard: {} })
    expect(restored.take(d, message)).toBe(false)
    expect(restored.text()).toBe(saved)
    E.nextCard(restored.t)
    expect(restored.t.hand?.back).toBeNull()
    const pots = restored.t.hand!.over!.pots
    expect(pots.map(p => ({ n: p.n, who: p.who }))).toEqual([
      { n: 32, who: [a, b, c] },
      { n: count === 1 ? 12 : 6, who: [a, b] }
    ])
    expect(E.total(restored.t)).toEqual(total)
  })
}

test('an old depleted table can count the refund and the separate award for the same sole winner without inventing a source', () => {
  const room = roomWith([8, 18, 20], E.NONE)
  const t = room.t
  const [a, b] = t.players.map(p => p.id)
  const total = E.total(t)
  expect(room.take(a, { t: 'lend', to: b, c: [4, 8, 15] })).toBe(true)
  expect(E.paper(t).map(p => p.net)).toEqual([300, -300])
  E.deal(t, () => 0, 0, a)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  while (turn() !== b) act({ k: 'check' })
  recordedRaise(room, 5, [0, 0, 5])
  recordedRaise(room, 10, [0, 1, 0])
  expect(E.player(t, a).has[2]).toBe(4)
  expect(E.player(t, b).has[2]).toBe(9)
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 0, 2],
    side: { [a]: [0, 1, 0], [b]: [0, 0, 5] }
  })
  const message = {
    t: 'act',
    move: { k: 'fold' },
    no: h.no,
    n: h.n,
    i: 'source-unknown'
  }
  expect(room.take(b, message)).toBe(true)
  expect(h.back).toEqual({
    id: a,
    n: 5,
    c: [0, 0, 5],
    swaps: [],
    sourceUnknown: true
  })
  expect(h.over?.back).toBeNull()
  expect(h.over?.gain).toEqual({ [a]: 12 })
  expect(h.over?.got).toEqual({ [a]: [0, 1, 2] })
  expect(E.worth(h.back!.c) + E.worth(h.over!.got[a])).toBe(17)
  expect(E.stacks(t, a)).toEqual([4, 9, 9])
  expect(E.player(t, a).has).toEqual([4, 10, 11])
  expect(E.player(t, b).has).toEqual([4, 8, 9])
  expect(E.total(t)).toEqual(total)
  expect(E.paper(t).map(p => p.net)).toEqual([306, -306])
  const saved = room.text()
  const restored = new Room({ text: saved, v: 2, heard: {} })
  for (const id of [a, b]) {
    const view = E.view(restored.t, id, () => true)
    expect(view.hand?.back).toEqual(h.back)
    expect(view.hand?.over?.gain).toEqual({ [a]: 12 })
    expect(view.hand?.over?.got).toEqual({ [a]: [0, 1, 2] })
  }
  expect(restored.take(b, message)).toBe(false)
  expect(restored.text()).toBe(saved)
})
