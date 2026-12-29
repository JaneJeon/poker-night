import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { sourceFor } from '../src/stack-layout.ts'
import { roomWith } from './exchange-fixture.ts'

function beforeThirdRaise() {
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

test('an exact last-round raise can be unavailable at nine but callable at eight or ten', () => {
  const { room, t, h, giver, needs, raiser, first } = beforeThirdRaise()
  const saved = room.text()
  const view = E.view(t, raiser, () => true)
  const total = E.total(t)
  for (const [c, allowed] of [
    [[0, 0, 8], true],
    [[0, 0, 9], false],
    [[0, 1, 0], true]
  ] as [E.Chips, boolean][]) {
    expect(E.raiseCanBeCalled(t, raiser, c)).toBe(allowed)
    expect(E.raiseCanBeCalled(view, raiser, c)).toBe(allowed)
  }
  expect(() =>
    room.take(raiser, {
      t: 'act',
      move: { k: 'raise', to: 9, c: [0, 0, 9] },
      no: h.no,
      n: h.n
    })
  ).toThrow('change')
  expect(room.text()).toBe(saved)
  for (const price of [8, 10])
    for (const voluntary of [false, true]) {
      const next = new Room({ text: saved, v: 2, heard: {} })
      const nh = next.t.hand!
      const act = (id: string, move: E.Move) =>
        next.take(id, { t: 'act', move, no: nh.no, n: nh.n })
      act(raiser, {
        k: 'raise',
        to: price,
        c: price === 8 ? [0, 0, 8] : [0, 1, 0]
      })
      if (voluntary)
        expect(next.take(first, { t: 'swap', with: giver, k: 1 })).toBe(true)
      for (const id of [first, giver, needs]) {
        expect(nh.seats[nh.turn].id).toBe(id)
        for (let i = 0; ; i++) {
          expect(i).toBeLessThan(10)
          const pay = E.owes(next.t, id)!
          if (pay.c) {
            act(id, { k: 'call', c: pay.c })
            break
          }
          expect(pay.change).not.toBeNull()
          next.take(id, { t: 'swap', k: pay.change!.k, with: pay.change!.who })
        }
      }
      expect(nh.over).toBeTruthy()
      expect(E.total(next.t)).toEqual(total)
    }
})

function oldRaised(price = 9, payment: E.Chips = [0, 0, 9]) {
  const { room, t, h, giver, needs, raiser, first } = beforeThirdRaise()
  // These exact prices were accepted by the deployed writer. Restore the
  // older accepted state so the current guard cannot hide recovery behavior.
  const p = E.player(t, raiser)
  const s = h.seats.find(s => s.id === raiser)!
  p.has = E.plus(p.has, payment, -1)
  p.chips = E.worth(p.has)
  h.pot = E.plus(h.pot, payment)
  s.bet = price
  s.paid += price
  s.put = payment
  s.acted = true
  s.last = { k: 'raise', n: price, allin: false }
  h.high = price
  h.by = raiser
  h.turn = h.seats.findIndex(s => s.id === first)
  h.n++
  h.did = {
    ...s.last,
    id: raiser,
    bet: price,
    c: payment,
    back: E.NONE,
    put: payment
  }
  const loaded = new Room({ text: room.text(), v: 2, heard: {} })
  expect(loaded.take(first, { t: 'swap', with: giver, k: 1 })).toBe(true)
  return { loaded, giver, needs, raiser, first }
}

test('old accepted price nine cannot authorize a further raise nineteen that strands a middle caller', () => {
  const { loaded, needs, first } = oldRaised()
  const prior = loaded.text()
  const hand = loaded.t.hand!
  expect(E.owes(loaded.t, needs)?.n).toBe(3)
  expect(E.raiseCanBeCalled(loaded.t, first, [0, 1, 9])).toBe(false)
  expect(() =>
    loaded.take(first, {
      t: 'act',
      move: { k: 'raise', to: 19, c: [0, 1, 9] },
      no: hand.no,
      n: hand.n
    })
  ).toThrow('change')
  expect(loaded.text()).toBe(prior)
})

test('already accepted older call can exchange with the actual collected heap and finish', () => {
  const { loaded, giver, needs, raiser, first } = oldRaised()
  const t = loaded.t
  const h = t.hand!
  const total = E.total(t)
  const call = (id: string) =>
    loaded.take(id, {
      t: 'act',
      move: { k: 'call', c: [0, 0, 9] },
      no: h.no,
      n: h.n
    })
  expect(call(first)).toBe(true)
  expect(call(giver)).toBe(true)
  const before = loaded.text()
  const seq = t.exchanges?.[needs]?.seq ?? 0
  expect(E.owes(t, needs, false)).toMatchObject({ n: 3, c: null, change: null })
  const pay = E.owes(t, needs)!
  expect(pay).toMatchObject({
    n: 3,
    c: [0, 1, 0],
    back: [0, 0, 7],
    change: null,
    closing: {
      gathered: [
        { id: giver, c: [0, 0, 9] },
        { id: raiser, c: [0, 0, 9] },
        { id: first, c: [0, 0, 9] }
      ],
      exchange: { give: [0, 1, 0], get: [0, 0, 10] },
      payment: [0, 0, 3],
      put: [0, 0, 9]
    }
  })
  expect(() => loaded.take(needs, { t: 'swap', with: 'pot', k: 1 })).toThrow(
    'none'
  )
  expect(loaded.text()).toBe(before)
  const columns = E.columnsOf(t, needs)
  const source = sourceFor(columns, { r0: 1 }, loaded.stackGeneration)
  const stale = { ...source, from: { r0: source.from.r0 - 1 } }
  expect(() =>
    loaded.take(needs, {
      t: 'act',
      move: { k: 'call', c: [0, 1, 0], source: stale },
      no: h.no,
      n: h.n,
      i: 'stale-source'
    })
  ).toThrow('late')
  expect(loaded.text()).toBe(before)
  const message = {
    t: 'act',
    move: { k: 'call', c: [0, 1, 0], source },
    no: h.no,
    n: h.n,
    i: 'recover-call'
  }
  expect(loaded.take(needs, message)).toBe(true)
  expect(t.exchanges?.[needs]?.seq).toBe(seq + 1)
  expect(h.did).toMatchObject({
    id: needs,
    k: 'call',
    n: 9,
    bet: 9,
    c: [0, 1, 0],
    back: [0, 0, 7],
    put: [0, 0, 9],
    closing: {
      ...pay.closing,
      exchange: { ...pay.closing!.exchange, source: { r0: 1 } },
      paymentSource: { w0: 3 }
    }
  })
  expect(h.seats.map(s => [s.bet, s.paid, s.put])).toEqual(
    Array(4).fill([0, 11, E.NONE])
  )
  expect(h.over?.gain).toEqual({ [h.over!.win]: 44 })
  expect(h.over?.got).toEqual({ [h.over!.win]: [0, 1, 34] })
  expect(E.stacks(t, needs)).toEqual([4, 17, 7])
  expect(h.did?.source).toEqual({ r0: 1 })
  expect(h.did?.closing?.exchange.source).toEqual({ r0: 1 })
  expect(h.did?.closing?.paymentSource).toEqual({ w0: 3 })
  const afterColumns = E.columnsOf(t, needs)
  expect(afterColumns[1]).toEqual(
    columns[1].map((n, i) => (i === 0 ? n - 1 : n))
  )
  expect(afterColumns[2]).toEqual([7])
  expect(E.total(t)).toEqual(total)
  const saved = loaded.text()
  const restored = new Room({ text: saved, v: 2, heard: {} })
  expect(restored.take(needs, message)).toBe(false)
  expect(restored.text()).toBe(saved)
  for (const id of [needs, giver, raiser, first]) {
    const view = E.view(restored.t, id, () => true)
    expect(view.hand?.closedCall).toEqual(h.did)
    expect(view.hand?.did).toMatchObject({
      bet: 9,
      c: [0, 1, 0],
      back: [0, 0, 7]
    })
  }
})

test('an older direct raise nineteen respects both red stack sources in the closing call', () => {
  const { loaded, giver, needs, first } = oldRaised(19, [0, 1, 9])
  const t = loaded.t
  const h = t.hand!
  const total = E.total(t)
  for (const id of [first, giver]) {
    expect(
      loaded.take(id, {
        t: 'act',
        move: { k: 'call', c: [0, 1, 9] },
        no: h.no,
        n: h.n
      })
    ).toBe(true)
  }
  const due = E.owes(t, needs)!
  expect(due).toMatchObject({
    n: 13,
    c: [0, 2, 0],
    back: [0, 0, 7],
    change: null
  })
  const columns = E.columnsOf(t, needs)
  const source = sourceFor(columns, { r0: 1, r1: 1 }, loaded.stackGeneration)
  expect(
    loaded.take(needs, {
      t: 'act',
      move: { k: 'call', c: [0, 2, 0], source },
      no: h.no,
      n: h.n
    })
  ).toBe(true)
  expect(h.did?.source).toEqual({ r0: 1, r1: 1 })
  expect(h.did?.closing?.exchange.source).toEqual({ r0: 1 })
  expect(h.did?.closing?.paymentSource).toEqual({ r1: 1, w0: 3 })
  expect(E.columnsOf(t, needs)[1]).toEqual(
    columns[1].map((n, i) => (i < 2 ? n - 1 : n))
  )
  expect(E.stacks(t, needs)).toEqual([4, 16, 7])
  expect(h.over?.gain).toEqual({ [h.over!.win]: 84 })
  expect(E.total(t)).toEqual(total)
})

test.each([1, 2])(
  'an older depleted street %i cannot pretend there is change',
  street => {
    const room = roomWith([4, 8, 1], [4, 8, 4])
    const t = room.t
    E.deal(t, () => 0, 0, '0')
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    if (street === 2) {
      while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
      E.nextCard(t)
    }
    while (h.seats[h.turn].id !== '1') E.act(t, '0', { k: 'check' })
    expect(E.raiseCanBeCalled(t, '1', [0, 0, 3])).toBe(false)
    // Old rooms could have already committed a price without the new guard.
    const p = E.player(t, '1')
    const s = h.seats.find(s => s.id === '1')!
    p.has = E.plus(p.has, [0, 0, 3], -1)
    p.chips = E.worth(p.has)
    h.pot = E.plus(h.pot, [0, 0, 3])
    s.bet = 3
    s.paid += 3
    s.put = [0, 0, 3]
    s.acted = true
    s.last = { k: 'bet', n: 3, allin: false }
    h.high = 3
    h.by = '1'
    h.turn = h.seats.findIndex(s => s.id === '0')
    h.n++
    const old = new Room({ text: room.text(), v: 2, heard: {} })
    const before = old.text()
    expect(E.owes(old.t, '0')).toEqual({
      n: 3,
      c: null,
      back: E.NONE,
      change: null
    })
    expect(() =>
      old.take('0', {
        t: 'act',
        move: { k: 'call', c: [0, 1, 0] },
        no: h.no,
        n: h.n
      })
    ).toThrow()
    expect(old.text()).toBe(before)
  }
)

test('later rounds keep black raises and capped all-in calls legal', () => {
  const room = roomWith([2, 0, 10], [1, 0, 10], [2, 2, 10])
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  const first = h.seats[h.turn].id
  const max = E.options(t, first)!.max
  const c = E.exact(E.player(t, first).has, max)!
  expect(c[0]).toBeGreaterThan(0)
  expect(E.raiseCanBeCalled(t, first, c)).toBe(true)
  E.act(t, first, { k: 'raise', to: max, c })
  while (!h.due) {
    const id = h.seats[h.turn].id
    const quote = E.owes(t, id)!
    if (!quote.c) {
      expect(quote.change).not.toBeNull()
      E.swap(t, id, quote.change!.k, quote.change!.who)
    } else E.act(t, id, { k: 'call', c: quote.c })
  }
  expect(h.seats.some(s => s.last?.allin)).toBe(true)
})
