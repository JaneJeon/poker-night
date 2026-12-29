import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { roomNow } from '../src/room-now.ts'
import { returnRequest } from './return-proof.ts'

let request = 0
const say = (r: Room, token: string, m: Record<string, unknown>) =>
  r.take(token, { ...m, i: String(++request) })
const token = (r: Room, id: string) =>
  Object.keys(r.playerOf).find(k => r.playerOf[k] === id)!
const sit = (r: Room, name: string, as = name) => {
  say(r, as, { t: 'sit', name })
  r.heard[`${as} line`] = r.now
}
const copy = (r: Room) =>
  new Room({ v: r.v, text: r.text(), heard: { ...r.heard } }, r.now)
const player = (r: Room, name: string) => E.player(r.t, r.playerOf[name])
const away = (r: Room, name: string) => delete r.heard[`${name} line`]
const next = (r: Room) => {
  const actor = r.t.players.find(p => r.online(p.id) && r.mayDeal(p.id))!
  say(r, token(r, actor.id), { t: 'deal', v: r.t.v })
}
const act = (r: Room, move: E.Move) => {
  const h = r.t.hand!
  say(r, token(r, h.seats[h.turn].id), { t: 'act', no: h.no, n: h.n, move })
}
const opening = (r: Room) => {
  next(r)
  const h = r.t.hand!
  for (const s of h.seats)
    say(r, token(r, s.id), { t: 'pick', no: h.no, cards: s.down.slice(0, 2) })
  next(r)
}
const checkRound = (r: Room) => {
  while (!r.t.hand!.due) act(r, { k: 'check' })
  next(r)
}
const allIn = (r: Room, n: number, c?: E.Chips) => {
  act(r, { k: 'raise', to: n, ...(c ? { c } : {}) })
  while (!r.t.hand!.due && !r.t.hand!.over)
    act(r, { k: 'call', ...(c ? { c } : {}) })
  while (!r.t.hand!.over && r.t.hand!.due) next(r)
  expect(r.t.hand!.over).toBeTruthy()
}
const remove = (r: Room, id: string) => {
  const caller = r.t.players.find(p => r.online(p.id))!
  const sender = token(r, caller.id)
  say(r, sender, returnRequest(r, sender, 'remove', id))
}
const collect = (r: Room, id: string) =>
  say(r, token(r, id), { t: 'stack', no: r.t.hand!.no })
const paper = (r: Room) =>
  E.paper(r.t)
    .map(p => [p.name, p.chips, p.net])
    .sort()
const available = (r: Room) => E.plus(E.CASE_CAPACITY, E.total(r.t), -1)

/** The old admission defect was reached from a new room through these real commands. */
function afterDLeaves() {
  const r = new Room(undefined, 1000)
  for (const p of ['a', 'b', 'c']) sit(r, p)
  opening(r)
  checkRound(r)
  act(r, { k: 'raise', to: 19, c: [0, 0, 19] })
  while (!r.t.hand!.due) act(r, { k: 'call', c: [0, 0, 19] })
  next(r)
  sit(r, 'd')
  for (let i = 0; i < 6; i++) {
    const id = r.playerOf.d
    say(r, 'd', {
      t: 'exchange',
      from: id,
      seq: r.t.exchanges?.[id]?.seq ?? 0,
      with: 'pot',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: r.t.hand!.no
    })
  }
  allIn(r, 280, [4, 8, 0])
  const winner = r.t.hand!.over!.win
  collect(r, winner)
  away(r, 'd')
  remove(r, r.playerOf.d)
  expect(E.total(r.t)).toEqual([10, 32, 80])
  expect(r.t.putAway.find(p => p.name === 'd')?.has).toEqual([6, 0, 0])
  return { r, winner }
}

describe('place.case-reserves-returns', () => {
  test('four ordinary people get the usual chips, and a freed owner takes the same amount back', () => {
    const r = new Room(undefined, 1000)
    for (const p of ['a', 'b', 'c', 'd']) sit(r, p)
    expect(r.t.players.map(p => p.has)).toEqual(Array(4).fill(E.CASE))
    const before = paper(r)
    away(r, 'd')
    remove(r, r.playerOf.d)
    const saved = r.t.putAway.find(p => p.name === 'd')!
    sit(r, 'd')
    expect(player(r, 'd').has).toEqual(saved.has)
    expect(paper(r)).toEqual(before)
  })
  test('a new buy-in uses real denominations, retains the old award and D reserve, then plays a hand', () => {
    const { r, winner } = afterDLeaves()
    const original = structuredClone(r.t.hand!.over)
    const saved = copy(r)
    sit(r, 'e')
    expect(player(r, 'e').has).toEqual([5, 5, 0])
    expect(E.total(r.t)).toEqual([15, 37, 80])
    expect(available(r)).toEqual([25, 3, 0])
    expect(r.t.hand!.over).toEqual(original)
    expect(r.t.putAway.find(p => p.name === 'd')?.has).toEqual([6, 0, 0])
    // The previous winner can be away; E lends two reds and all three present people play.
    away(r, token(r, winner))
    for (const p of r.t.players.filter(p => !p.chips))
      say(r, 'e', { t: 'lend', to: p.id, c: [0, 1, 0] })
    opening(r)
    act(r, { k: 'raise', to: 2, c: [0, 0, 2] })
    act(r, { k: 'call', c: [0, 0, 2] })
    act(r, { k: 'call', c: [0, 0, 2] })
    while (!r.t.hand!.over) {
      if (r.t.hand!.due) next(r)
      else act(r, { k: 'check' })
    }
    expect(E.total(r.t)).toEqual([15, 37, 80])
    expect(E.paper(r.t).reduce((n, p) => n + p.net, 0)).toBe(0)
    sit(saved, 'd')
    expect(player(saved, 'd').has).toEqual([6, 0, 0])
    expect(saved.t.putAway).toHaveLength(0)
    expect(E.total(saved.t)).toEqual([16, 32, 80])
  })
  test('a loan-adjusted saved line returns without a new claim, and another new sitter fits the case', () => {
    const { r, winner } = afterDLeaves()
    sit(r, 'e')
    const borrower = r.t.players.find(p => !p.chips)!
    const borrowerToken = token(r, borrower.id)
    say(r, token(r, winner), { t: 'lend', to: borrower.id, c: [1, 0, 0] })
    const loan = structuredClone(r.t.loans)
    const before = paper(r)
    away(r, borrowerToken)
    remove(r, borrower.id)
    sit(r, borrower.name, borrowerToken)
    expect(player(r, borrowerToken).chips).toBe(50)
    expect(r.t.loans).toEqual(loan)
    expect(paper(r)).toEqual(before)
    away(r, 'e')
    remove(r, r.playerOf.e)
    sit(r, 'f')
    expect(player(r, 'f').chips).toBe(300)
    expect(available(r).every(n => n >= 0)).toBe(true)
    expect(
      E.claimsFit(
        available(r),
        r.t.putAway.map(p => E.worth(p.has))
      )
    ).toBe(true)
  })
  test('a vacant chair does not spend D’s reserve on a new line; D returns and no money is lost', () => {
    const { r } = afterDLeaves()
    sit(r, 'e')
    for (const name of ['f', 'g']) {
      const zero = r.t.players.find(p => !p.chips)!
      away(r, token(r, zero.id))
      remove(r, zero.id)
      sit(r, name)
    }
    opening(r)
    checkRound(r)
    allIn(r, 299)
    for (const id of Object.keys(r.t.hand!.over!.gain)) collect(r, id)
    const zero = r.t.players.find(p => !p.chips)!
    away(r, token(r, zero.id))
    remove(r, zero.id)
    sit(r, 'h')
    const second = r.t.players.find(p => !p.chips)!
    away(r, token(r, second.id))
    remove(r, second.id)
    expect(E.worth(available(r))).toBe(380)
    expect(r.view('i')).toMatchObject({ newBuyIn: false })
    expect(roomNow(r, 'i')).toMatchObject({
      is: 'door',
      full: false,
      newBuyIn: false
    })
    const before = r.text()
    const beforePaper = paper(r)
    expect(() => sit(r, 'i')).toThrow('case')
    expect(r.text()).toBe(before)
    expect(r.playerOf.i).toBeUndefined()
    sit(r, 'd')
    expect(player(r, 'd').has).toEqual([6, 0, 0])
    expect(paper(r)).toEqual(beforePaper)
    expect(E.worth(E.total(r.t))).toBe(2400)
  })
})

// Synthetic persisted fixtures cover previous writers' already-invalid balances.
function stored(tableMix: E.Chips, savedMix: E.Chips) {
  const r = new Room(undefined, 1000)
  for (const name of ['a', 'b', 'c']) sit(r, name)
  const a = player(r, 'a')
  a.has = tableMix
  a.chips = E.worth(tableMix)
  for (const name of ['b', 'c']) {
    const p = player(r, name)
    p.has = E.NONE
    p.chips = 0
  }
  r.t.putAway.push({ name: 'd', has: savedMix, lent: -50 })
  a.lent = 50
  r.t.loans = [{ from: 'a', to: 'd', n: 50 }]
  r.t.dealer = a.id
  return copy(r)
}

test('historical excess does not fund a fresh seat; a physically possible prior return keeps the same paper', () => {
  const r = stored([14, 40, 100], [6, 0, 0])
  const original = paper(r)
  const before = r.text()
  expect(r.view('new')).toMatchObject({ newBuyIn: false })
  expect(roomNow(r, 'new')).toMatchObject({ is: 'door', newBuyIn: false })
  expect(() => sit(r, 'new')).toThrow('case')
  expect(r.text()).toBe(before)
  sit(r, 'd')
  expect(player(r, 'd').has).toEqual([6, 0, 0])
  expect(player(r, 'd').lent).toBe(-50)
  expect(paper(r)).toEqual(original)
  expect(E.total(r.t)).toEqual([20, 40, 100])
})

test('an equivalent physical return preserves the line even in a historical room, but an impossible claim stays saved', () => {
  const r = stored([14, 40, 100], [4, 2, 80])
  const before = paper(r)
  sit(r, 'd')
  expect(player(r, 'd').has).toEqual([6, 0, 0])
  expect(paper(r)).toEqual(before)
  const impossible = stored([40, 40, 100], [6, 0, 0])
  const snapshot = impossible.text()
  expect(() => sit(impossible, 'd')).toThrow('case')
  expect(impossible.text()).toBe(snapshot)
  expect(impossible.t.putAway.find(p => p.name === 'd')?.has).toEqual([6, 0, 0])
})

test('a physically fitting exact return can choose a playable equivalent instead of stranding the next ante', () => {
  const r = stored([12, 30, 0], [4, 2, 80])
  r.t.putAway.push({ name: 'h', has: [6, 0, 0], lent: 0 })
  const before = paper(r)
  expect(E.seatMix(r.t, 'h')).toEqual([6, 0, 0])
  sit(r, 'h')
  expect(player(r, 'h').has).toEqual([4, 8, 20])
  expect(paper(r)).toEqual(before)
  expect(E.claimsFit(available(r), [300])).toBe(true)
  opening(r)
  act(r, { k: 'raise', to: 2, c: [0, 0, 2] })
  act(r, { k: 'call', c: [0, 0, 2] })
  while (!r.t.hand!.over) {
    if (r.t.hand!.due) next(r)
    else act(r, { k: 'check' })
  }
  expect(E.total(r.t)).toEqual([16, 38, 20])
})

test('a historical room with no legal ante keeps its seats and explains why the keeper cannot deal', () => {
  const r = new Room(undefined, 1000)
  for (const id of ['E', 'C', 'D']) sit(r, id)
  const [e, c, d] = ['E', 'C', 'D'].map(id => player(r, id))
  for (const [p, has, lent] of [
    [e, [1, 0, 0], -100],
    [c, [4, 3, 0], 150],
    [d, [1, 0, 0], -50]
  ] as const)
    Object.assign(p, { has: [...has], chips: E.worth([...has]), lent })
  r.t.putAway = [
    { name: 'B', has: [15, 28, 0], lent: 100 },
    { name: 'A', has: [0, 6, 80], lent: -100 }
  ]
  r.t.loans = [
    { from: 'C', to: 'A', n: 50 },
    { from: 'B', to: 'A', n: 50 },
    { from: 'B', to: 'E', n: 50 },
    { from: 'C', to: 'D', n: 50 },
    { from: 'C', to: 'E', n: 50 }
  ]
  r.t.dealer = e.id
  const total = E.total(r.t)
  const lines = paper(r)
  const snapshot = r.text()
  expect(E.claimsFit([-1, 40, 80], [0])).toBe(false)
  expect(E.raiseCanBeCalled(r.t, e.id, [0, 0, 1])).toBe(true)
  expect(E.canDeal(r.t, e.id, [e.id, c.id, d.id])).toBe(false)
  expect(r.mayDeal(e.id)).toBe(false)
  expect(r.view('E')).toMatchObject({ deal: false, dealBlocked: 'change' })
  expect(r.view('C')).toMatchObject({ deal: false, dealBlocked: 'change' })
  expect(r.view('D')).toMatchObject({ deal: false, dealBlocked: 'change' })
  expect(r.view('guest')).not.toHaveProperty('dealBlocked')
  expect(r.text()).toBe(snapshot)
  const message = { t: 'deal', v: r.t.v, i: 'refused-ante' }
  expect(() => r.take('E', message)).toThrow('change')
  expect(r.text()).toBe(snapshot)
  expect(r.lastRequestOf.E).not.toBe(message.i)
  expect(() => E.deal(r.t, () => 0, 0, e.id, [e.id, c.id, d.id])).toThrow(
    'change'
  )
  expect(r.text()).toBe(snapshot)
  expect(E.total(r.t)).toEqual(total)
  expect(paper(r)).toEqual(lines)
  // A saved owner can still return the actual reserve. Nothing was borrowed
  // from their paper to make the blocked ante possible.
  sit(r, 'A')
  expect(player(r, 'A').has).toEqual([0, 6, 80])
  expect(paper(r)).toEqual(lines)
  expect(r.view('E')).toMatchObject({ deal: true })
  expect(r.view('E')).not.toHaveProperty('dealBlocked')
  expect(r.view('C')).not.toHaveProperty('dealBlocked')
  expect(r.take('E', { t: 'deal', v: r.t.v, i: 'fresh-deal' })).toBe(true)
  expect(r.t.hand?.pot).toEqual([0, 0, 4])
  expect(
    E.canDeal(
      r.t,
      e.id,
      r.t.players.map(p => p.id)
    )
  ).toBe(false)
  expect(paper(r)).toEqual(lines)
})

test('the practice room may allow the human to deal without changing the actual keeper', () => {
  class PracticeRoom extends Room {
    mayStart() {
      return true
    }
  }
  const r = new PracticeRoom(undefined, 1000)
  for (const id of ['a', 'b']) sit(r, id)
  expect(r.keeper()).toBe(r.playerOf.a)
  expect(r.view('b')).toMatchObject({ deal: true })
  expect(r.view('b')).not.toHaveProperty('dealBlocked')
  expect(r.take('b', { t: 'deal', v: r.t.v })).toBe(true)
  expect(r.t.dealer).toBe(r.playerOf.a)
  expect(r.t.hand?.pot).toEqual([0, 0, 2])
})
