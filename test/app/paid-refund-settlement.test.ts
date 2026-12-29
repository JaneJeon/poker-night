import { afterEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { roomWith } from '../exchange-fixture.ts'
import type { Room } from '../../src/room.ts'
import { packed } from '../../src/stack-layout.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { createTable } from '../../src/app/state/play.ts'
import { listen } from '../../src/app/sound/listen.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { happen, settle } from '../../src/app/things/settle.ts'
import {
  chipsIn,
  count,
  unpacked,
  type Things
} from '../../src/app/things/thing.ts'
import type { ChipPlace } from '../../src/app/things/place.ts'

// Restore a price an older writer accepted, following the core's historical
// refund fixture. The current guard must reject the same optional raise.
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
  p.columns = packed(p.has)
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

const on = (things: Things, place: ChipPlace) => count(chipsIn(things, place))
const idsAt = (things: Things, place: ChipPlace) =>
  chipsIn(things, place).map(c => c.id)

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

for (const reverse of [true, false]) {
  test(`the forced net 19 refund ${reverse ? 'returns real change simultaneously' : 'gathers only the other matched spot first'}`, () => {
    const room = reverse
      ? roomWith([4, 8, 19], [4, 8, 21])
      : roomWith([4, 9, 12], [4, 8, 18])
    const t = room.t
    const [a, b] = t.players.map(p => p.id)
    E.deal(t, () => 0, 0, a)
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const turn = () => h.seats[h.turn].id
    const act = (move: E.Move) =>
      expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
    act({ k: 'raise', to: 3, c: [0, 0, 3] })
    act({ k: 'call', c: [0, 0, 3] })
    E.nextCard(t)
    while (turn() !== b) act({ k: 'check' })
    recordedRaise(room, 9, [0, 0, 9])
    recordedRaise(room, 28, [0, 2, 8])
    const before = structuredClone(room.said(b)!)
    let things = settle(unpacked(), before, 'look').things
    const initialOwn = idsAt(things, `bet:${a}`)
    const initialOther = idsAt(things, `bet:${b}`)
    const initialPrivate = on(things, `stacks:${a}`)
    act({ k: 'fold' })
    expect(h.back?.n).toBe(19)
    expect(h.over?.gain).toEqual({ [a]: 26 })
    const after = structuredClone(room.said(b)!)
    const story = steps(before, after)
    expect(story.map(s => s.act)).toEqual(
      reverse
        ? ['fold', 'back', 'gather', 'turn', 'win', 'say']
        : ['fold', 'gather', 'exchange', 'back', 'gather', 'turn', 'win', 'say']
    )
    for (const [i, scene] of story.entries()) {
      const result = happen(things, scene.table, scene.act).at(-1)!
      expect(result.faults).toEqual([])
      const moved = result.moved.filter(m => !m.id.startsWith('card'))
      if (!reverse && i === 1) {
        expect(moved.map(m => m.id).sort()).toEqual([...initialOther].sort())
        expect(moved.every(m => m.from === `bet:${b}` && m.to === 'heap')).toBe(
          true
        )
        expect(idsAt(result.things, `bet:${a}`)).toEqual(initialOwn)
        expect(scene.table.hand!.seats.find(s => s.id === b)?.paid).toBe(
          before.hand!.seats.find(s => s.id === b)?.paid
        )
      }
      if (scene.act === 'back') {
        expect(on(result.things, `bet:${a}`)).toEqual([0, 0, 9])
        expect(on(result.things, `stacks:${a}`)).toEqual(
          E.plus(
            E.plus(initialPrivate, h.back!.c),
            reverse ? [0, 0, 1] : E.NONE,
            -1
          )
        )
        if (reverse) {
          expect(
            moved.filter(m => m.from === `stacks:${a}` && m.to === `bet:${a}`)
          ).toHaveLength(1)
          expect(
            moved.filter(m => m.from === `bet:${a}` && m.to === `stacks:${a}`)
          ).toHaveLength(2)
          expect(idsAt(result.things, `bet:${b}`)).toEqual(initialOther)
          expect(on(result.things, 'heap')).toEqual([0, 0, 8])
        } else {
          expect(moved).toHaveLength(10)
          expect(
            moved.every(m => m.from === `bet:${a}` && m.to === `stacks:${a}`)
          ).toBe(true)
          expect(on(result.things, `bet:${b}`)).toEqual(E.NONE)
          expect(on(result.things, 'heap')).toEqual([0, 1, 7])
        }
      }
      things = result.things
    }
    expect(on(things, `won:${a}`)).toEqual(h.over!.got[a])
    expect(E.worth(on(things, `won:${a}`))).toBe(26)
    expect(steps(after, after).map(s => s.act)).toEqual(['say'])
  })
}

for (const count of [1, 2]) {
  test(`only the ${count} named matched spots gather before the refund and both side pots remain`, () => {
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
    E.deal(t, () => 0, 0, d)
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const turn = () => h.seats[h.turn].id
    const act = (move: E.Move) =>
      expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
    act({ k: 'raise', to: 2, c: [0, 0, 2] })
    while (!h.due) act({ k: 'call', c: [0, 0, 2] })
    E.nextCard(t)
    room.take(d, { t: 'swap', with: 'pot', k: 1 })
    while (turn() !== d) act({ k: 'check' })
    const price = count === 1 ? 9 : 7
    const raised = count === 1 ? 28 : 23
    recordedRaise(room, price, [0, 0, price])
    recordedRaise(room, raised, [0, 2, raised - 20])
    act({ k: 'call', c: [0, 0, price] })
    act({ k: 'call', c: [0, 0, 5] })
    const view = () => structuredClone(room.said(c)!)
    const before = view()
    let things = settle(unpacked(), before, 'look').things
    const gathered = count === 1 ? [d] : [d, b]
    const untouched = count === 1 ? [b, c] : [c]
    const kept = untouched.map(id => idsAt(things, `bet:${id}`))
    const expected = gathered.flatMap(id => idsAt(things, `bet:${id}`)).sort()
    act({ k: 'fold' })
    const after = view()
    const story = steps(before, after)
    expect(story.map(s => s.act)).toEqual([
      'fold',
      'gather',
      'exchange',
      'back',
      'turn',
      'say'
    ])
    for (const scene of story) {
      const result = happen(things, scene.table, scene.act).at(-1)!
      expect(result.faults).toEqual([])
      if (scene.act === 'gather')
        expect(result.moved.map(m => m.id).sort()).toEqual(expected)
      for (const [i, id] of untouched.entries())
        expect(idsAt(result.things, `bet:${id}`)).toEqual(kept[i])
      things = result.things
    }
    E.nextCard(t)
    const final = view()
    const award = steps(after, final)
    expect(award[0].act).toBe('gather')
    expect(award.some(s => s.act === 'back')).toBe(false)
    for (const scene of award) {
      const result = happen(things, scene.table, scene.act).at(-1)!
      expect(result.faults).toEqual([])
      things = result.things
    }
    expect(h.over!.pots.map(p => p.n)).toEqual([32, count === 1 ? 12 : 6])
    expect(E.worth(on(things, `won:${a}`))).toBe(count === 1 ? 44 : 38)
  })
}

test('a terminal refund with no knowable source draws its separate refund and award directly and silently', () => {
  const room = roomWith([8, 18, 20], E.NONE)
  const t = room.t
  const [a, b] = t.players.map(p => p.id)
  expect(room.take(a, { t: 'lend', to: b, c: [4, 8, 15] })).toBe(true)
  E.deal(t, () => 0, 0, a)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  while (turn() !== b) act({ k: 'check' })
  recordedRaise(room, 5, [0, 0, 5])
  recordedRaise(room, 10, [0, 1, 0])
  const before = [a, b].map(id => structuredClone(room.said(id)!))
  act({ k: 'fold' })
  expect(h.back).toMatchObject({
    id: a,
    n: 5,
    c: [0, 0, 5],
    sourceUnknown: true
  })
  expect(h.over!.gain).toEqual({ [a]: 12 })
  expect(h.over!.got).toEqual({ [a]: [0, 1, 2] })
  vi.useFakeTimers()
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  for (const [i, id] of [a, b].entries()) {
    const now = structuredClone(room.said(id)!)
    expect(steps(before[i], now).map(s => s.act)).toEqual(['look'])
    const table = createTable()
    const played: Sound[] = []
    const layout = layoutFor({ width: 1470, height: 800 }, [
      id,
      id === a ? b : a,
      'free:2',
      'free:3'
    ])
    const leave = listen(table.store, () => layout, {
      wake: vi.fn(),
      hush: vi.fn(),
      play: s => void played.push(s)
    })
    table.hear(before[i])
    table.hear(now)
    vi.runAllTimers()
    expect(played).toEqual([])
    expect(table.store.getState().trips.size).toBe(0)
    expect(on(table.store.getState().things, `stacks:${a}`)).toEqual([4, 9, 9])
    expect(on(table.store.getState().things, `won:${a}`)).toEqual([0, 1, 2])
    expect(now.paper.map(p => p.net)).toEqual([306, -306])
    expect(steps(now, now).map(s => s.act)).toEqual(['say'])
    leave()
  }
})
