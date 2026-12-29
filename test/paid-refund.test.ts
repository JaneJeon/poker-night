import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { roomWith } from './exchange-fixture.ts'

for (const useLoose of [true, false]) {
  test(`bet.spot-holds-what-was-bet: the owner makes actual ${useLoose ? 'heap' : 'private'} change before a last-resort paid-spot refund`, () => {
    const room = useLoose
      ? roomWith([5, 13, 13], [7, 6, 9], [0, 5, 38])
      : roomWith([5, 13, 20], [7, 8, 6], [0, 3, 34])
    const t = room.t
    const [c, a, b] = t.players.map(p => p.id)
    const total = E.total(t)
    expect(total).toEqual([12, 24, 60])
    E.deal(t, () => 0, 0, c)
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const turn = () => h.seats[h.turn]?.id
    const act = (id: string, move: E.Move) =>
      room.take(id, { t: 'act', move, no: h.no, n: h.n })
    if (useLoose) {
      act(turn(), { k: 'raise', to: 4, c: [0, 0, 4] })
      act(turn(), { k: 'raise', to: 24, c: [0, 2, 4] })
      act(turn(), { k: 'call', c: [0, 2, 4] })
      act(turn(), { k: 'call', c: [0, 2, 0] })
      E.nextCard(t)
      room.take(c, { t: 'swap', with: 'pot', k: 1 })
      expect(h.pot).toEqual([0, 7, 5])
    } else {
      while (!h.due) act(turn(), { k: 'check' })
      E.nextCard(t)
      expect(h.pot).toEqual([0, 0, 3])
    }
    while (turn() !== c) act(turn(), { k: 'check' })
    act(c, { k: 'raise', to: 63, c: [0, 5, 13] })
    act(a, { k: 'raise', to: 100, c: [2, 0, 0] })
    act(b, { k: 'call', c: [0, 3, 33] })
    const before = E.splitBets(h)
    const privateBefore = Object.fromEntries(t.players.map(p => [p.id, p.has]))
    const message = {
      t: 'act',
      move: { k: 'fold' },
      no: h.no,
      n: h.n,
      i: 'fold-for-refund'
    }
    expect(room.take(c, message)).toBe(true)
    expect(h.due).toBe(true)
    const back = h.back!
    expect(back.id).toBe(a)
    expect([back.n, back.c]).toEqual([37, [0, 3, 7]])
    expect(back.swaps).toEqual(
      useLoose ? [] : [{ who: a, give: [0, 5, 0], get: [1, 0, 0] }]
    )
    expect(back.exchanges).toEqual([
      ...(useLoose
        ? [
            {
              after: 0,
              at: 'heap',
              with: 'pot',
              give: [1, 0, 0],
              get: [0, 5, 0]
            }
          ]
        : []),
      {
        after: useLoose ? 0 : 1,
        at: 'bet',
        with: c,
        give: [0, 1, 0],
        get: [0, 0, 10]
      }
    ])
    const after = E.splitBets(h)
    expect(after).toEqual({
      complete: true,
      left: useLoose ? [1, 2, 5] : [0, 0, 3],
      side: { [c]: [0, 6, 3], [a]: [1, 1, 3], [b]: [0, 3, 33] }
    })
    expect(E.total(t)).toEqual(total)

    // Interpret each actual source once, in the recorded order, before the
    // unmatched return. This is the chip information a pace consumer needs.
    const moves = { ...before.side }
    const privateMoves = { ...privateBefore }
    let loose = before.left
    for (let n = 0; n <= back.swaps.length; n++) {
      for (const x of back.exchanges!.filter(x => x.after === n)) {
        const held = x.at === 'heap' ? loose : moves[x.with]
        expect(x.give.every((k, i) => k <= moves[a][i])).toBe(true)
        expect(x.get.every((k, i) => k <= held[i])).toBe(true)
        expect(E.worth(x.give)).toBe(E.worth(x.get))
        const received = E.plus(E.plus(held, x.give), x.get, -1)
        if (x.at === 'heap') loose = received
        else moves[x.with] = received
        moves[a] = E.plus(E.plus(moves[a], x.get), x.give, -1)
      }
      const swap = back.swaps[n]
      if (swap) {
        expect(swap.get.every((v, i) => v <= moves[a][i])).toBe(true)
        expect(swap.give.every((v, i) => v <= privateMoves[swap.who][i])).toBe(
          true
        )
        privateMoves[swap.who] = E.plus(
          E.plus(privateMoves[swap.who], swap.get),
          swap.give,
          -1
        )
        moves[a] = E.plus(E.plus(moves[a], swap.give), swap.get, -1)
      }
    }
    expect(back.c.every((v, i) => v <= moves[a][i])).toBe(true)
    moves[a] = E.plus(moves[a], back.c, -1)
    privateMoves[a] = E.plus(privateMoves[a], back.c)
    expect({ side: moves, left: loose }).toEqual({
      side: after.side,
      left: after.left
    })
    expect(Object.fromEntries(t.players.map(p => [p.id, p.has]))).toEqual(
      privateMoves
    )

    const saved = room.text()
    const restored = new Room({ text: saved, v: 2, heard: {} })
    for (const id of [a, b, c]) {
      const view = E.view(restored.t, id, () => true)
      expect(view.hand?.back).toEqual(back)
      expect(view.hand?.seats.map(s => s.put)).toEqual(
        h.seats.map(s => after.side[s.id])
      )
      // The already-loaded legacy page splits the public pot greedily, using
      // stored puts when they fit. Its static view ignores the new event list.
      let heap = view.hand!.pot
      const side: Record<string, E.Chips> = {}
      for (const s of view.hand!.seats)
        if (s.bet > 0) {
          const put = s.put ?? E.NONE
          const own =
            put.every((n, i) => n >= 0 && n <= heap[i]) &&
            E.worth(put) === s.bet
              ? put
              : E.exact(heap, s.bet)
          if (own) {
            side[s.id] = own
            heap = E.plus(heap, own, -1)
          }
        }
      expect({ heap, side }).toEqual({ heap: after.left, side: after.side })
    }
    expect(restored.take(c, message)).toBe(false)
    expect(restored.text()).toBe(saved)
    E.nextCard(restored.t)
    expect(restored.t.hand?.back).toBeNull()
    expect(E.splitBets(restored.t.hand!)).toEqual({
      complete: true,
      left: restored.t.hand!.pot,
      side: {}
    })
    expect(E.total(restored.t)).toEqual(total)
  })
}

test('an oversized refund returns two real reds and takes one real white as change', () => {
  const room = roomWith([4, 8, 19], [4, 8, 21])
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
  act({ k: 'raise', to: 9, c: [0, 0, 9] })
  act({ k: 'raise', to: 28, c: [0, 2, 8] })
  const before = E.splitBets(h)
  expect(before).toEqual({
    complete: true,
    left: [0, 0, 8],
    side: { [a]: [0, 2, 8], [b]: [0, 0, 9] }
  })
  const message = {
    t: 'act',
    move: { k: 'fold' },
    no: h.no,
    n: h.n,
    i: 'reverse-fold'
  }
  expect(room.take(b, message)).toBe(true)
  const refund = h.back!
  expect(refund).toEqual({
    id: a,
    n: 19,
    c: [0, 2, 0],
    change: [0, 0, 1],
    swaps: []
  })
  expect(E.worth(refund.c) - E.worth(refund.change!)).toBe(refund.n)
  expect(h.seats.map(s => s.put)).toEqual([
    [0, 0, 9],
    [0, 0, 9]
  ])
  expect(h.over?.gain).toEqual({ [a]: 26 })
  expect(h.over?.got).toEqual({ [a]: [0, 0, 26] })
  // An old result reader can skip the shortcut. It cannot mistake gross 20
  // for net 19, while the canonical hand has both actual chip transfers.
  expect(h.over?.back).toBeNull()
  expect(E.player(t, a).has).toEqual([4, 8, 32])
  expect(E.player(t, b).has).toEqual([4, 8, 8])
  expect(E.total(t)).toEqual(total)
  const saved = room.text()
  const restored = new Room({ text: saved, v: 2, heard: {} })
  expect(E.view(restored.t, b, () => true).hand?.back).toEqual(refund)
  expect(restored.take(b, message)).toBe(false)
  expect(restored.text()).toBe(saved)
})

test('a completed betting round can retain a reverse refund until the next card', () => {
  const room = roomWith([6, 13, 18], [6, 12, 20], [0, 0, 12])
  const t = room.t
  const [c, a, b] = t.players.map(p => p.id)
  const total = E.total(t)
  E.deal(t, () => 0, 0, c)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  act({ k: 'raise', to: 2, c: [0, 0, 2] })
  act({ k: 'call', c: [0, 0, 2] })
  act({ k: 'call', c: [0, 0, 2] })
  E.nextCard(t)
  while (turn() !== c) act({ k: 'check' })
  act({ k: 'raise', to: 9, c: [0, 0, 9] })
  act({ k: 'raise', to: 28, c: [0, 2, 8] })
  act({ k: 'call', c: [0, 0, 9] })
  act({ k: 'fold' })
  expect(h.back).toEqual({
    id: a,
    n: 19,
    c: [0, 2, 0],
    change: [0, 0, 1],
    swaps: []
  })
  expect(h.faceUp).toBe(true)
  expect(h.due).toBe(true)
  expect(E.splitBets(h)).toEqual({
    complete: true,
    left: [0, 0, 9],
    side: { [c]: [0, 0, 9], [a]: [0, 0, 9], [b]: [0, 0, 9] }
  })
  const restored = new Room({ text: room.text(), v: 2, heard: {} })
  const before = restored.text()
  // No further player decision can cause a finish from this saved refund.
  for (const id of [a, b, c]) E.quit(restored.t, id)
  expect(restored.text()).toBe(before)
  expect(restored.take(c, { t: 'deal', v: restored.t.v })).toBe(true)
  expect(restored.t.hand?.back).toBeNull()
  expect(restored.t.hand?.over?.back).toBeNull()
  expect(restored.t.hand?.over?.gain).toEqual({ [a]: 36 })
  expect(E.total(restored.t)).toEqual(total)
})
