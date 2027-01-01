import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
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
  for (let i = 0; i < 6; i++) say(r, 'd', { t: 'swap', k: 1, with: 'pot' })
  allIn(r, 280, [4, 8, 0])
  const winner = r.t.hand!.over!.win
  collect(r, winner)
  away(r, 'd')
  remove(r, r.playerOf.d)
  expect(E.total(r.t)).toEqual([10, 32, 80])
  expect(r.t.putAway.find(p => p.name === 'd')?.has).toEqual([6, 0, 0])
  return r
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
  test('a new player takes 300 without changing the award or spending D’s chips', () => {
    const r = afterDLeaves()
    const original = structuredClone(r.t.hand!.over)
    const saved = copy(r)
    sit(r, 'e')
    expect(player(r, 'e').has).toEqual([5, 5, 0])
    expect(E.total(r.t)).toEqual([15, 37, 80])
    expect(available(r)).toEqual([25, 3, 0])
    expect(r.t.hand!.over).toEqual(original)
    expect(r.t.putAway.find(p => p.name === 'd')?.has).toEqual([6, 0, 0])
    sit(saved, 'd')
    expect(player(saved, 'd').has).toEqual([6, 0, 0])
    expect(saved.t.putAway).toHaveLength(0)
    expect(E.total(saved.t)).toEqual([16, 32, 80])
  })
  test('a vacant chair does not spend D’s reserve on a new line; D returns and no money is lost', () => {
    const r = afterDLeaves()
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
    expect(E.seatMix(r.t)).toBeNull()
    expect(r.welcome('i', 'i')).toBe(false)
    const returningZero = copy(r)
    sit(returningZero, second.name)
    expect(player(returningZero, second.name).chips).toBe(0)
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

// Reopen a saved room with one funded player, two broke players and a loan.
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

test('two returns of 75 each need five whites apiece even though 150 needs none', () => {
  const r = stored([31, 33, 70], [1, 2, 5])
  r.t.putAway.push(
    { name: 'e', has: [1, 2, 5], lent: 0 },
    { name: 'f', has: [0, 0, 0], lent: 0 },
    { name: 'g', has: [0, 0, 0], lent: 0 }
  )
  expect(available(r)).toEqual([9, 7, 10])
  sit(r, 'h')
  expect(player(r, 'h').has).toEqual([6, 0, 0])
  for (const name of ['d', 'e']) {
    const broke = r.t.players.find(p => !p.chips)!
    away(r, token(r, broke.id))
    remove(r, broke.id)
    sit(r, name)
    expect(player(r, name).chips).toBe(75)
  }
  expect(E.paper(r.t).reduce((sum, line) => sum + line.net, 0)).toBe(0)
})

test('a returning player brings small chips when the table needs change for the ante', () => {
  const r = stored([12, 30, 0], [4, 2, 80])
  r.t.putAway.push({ name: 'h', has: [6, 0, 0], lent: 0 })
  const before = paper(r)
  sit(r, 'h')
  expect(player(r, 'h').has).toEqual([4, 8, 20])
  expect(paper(r)).toEqual(before)
  next(r)
  expect(r.t.hand?.pot).toEqual([0, 0, 2])
})

test('an overdrawn room can pay a saved balance but cannot admit a new player', () => {
  const r = stored([14, 40, 100], [6, 0, 0])
  const original = paper(r)
  const before = r.text()
  expect(r.view('new')).toMatchObject({ newBuyIn: false })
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
