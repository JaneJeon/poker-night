import { afterEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { roomWith } from '../exchange-fixture.ts'
import { capturedRoundOne } from '../heap-exchange-fixture.ts'
import { sourceFor } from '../../src/stack-layout.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { trips } from '../../src/app/pace/trips.ts'
import { createTable } from '../../src/app/state/play.ts'
import { listen } from '../../src/app/sound/listen.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { happen, settle } from '../../src/app/things/settle.ts'
import { visiblePaid, type Said } from '../../src/app/things/said.ts'
import {
  chipsIn,
  count,
  isChip,
  unpacked,
  type Things
} from '../../src/app/things/thing.ts'
import type { ChipPlace } from '../../src/app/things/place.ts'

// The same legal Room sequence as the core's ordered paid-refund regression.
function refundRoom(useLoose: boolean, finalStreet = false) {
  const room = useLoose
    ? roomWith([5, 13, 13], [7, 6, 9], [0, 5, 38])
    : roomWith([5, 13, 20], [7, 8, 6], [0, 3, 34])
  const t = room.t
  const [c, a, b] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, c)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn]?.id
  const act = (id: string, move: E.Move) =>
    expect(room.take(id, { t: 'act', move, no: h.no, n: h.n })).toBe(true)
  if (useLoose) {
    act(turn(), { k: 'raise', to: 4, c: [0, 0, 4] })
    act(turn(), { k: 'raise', to: 24, c: [0, 2, 4] })
    act(turn(), { k: 'call', c: [0, 2, 4] })
    act(turn(), { k: 'call', c: [0, 2, 0] })
    E.nextCard(t)
    expect(room.take(c, { t: 'swap', with: 'pot', k: 1 })).toBe(true)
  } else {
    while (!h.due) act(turn(), { k: 'check' })
    E.nextCard(t)
  }
  if (finalStreet) {
    while (!h.due) act(turn(), { k: 'check' })
    E.nextCard(t)
  }
  while (turn() !== c) act(turn(), { k: 'check' })
  act(c, { k: 'raise', to: 63, c: [0, 5, 13] })
  act(a, { k: 'raise', to: 100, c: [2, 0, 0] })
  act(b, { k: 'call', c: [0, 3, 33] })
  const view = (me: string) => structuredClone(room.said(me)!)
  return { room, t, h, c, a, b, act, view }
}

function on(things: Things, place: ChipPlace) {
  return count(chipsIn(things, place))
}
const idsAt = (things: Things, place: ChipPlace) =>
  chipsIn(things, place).map(c => c.id)

for (const useLoose of [true, false]) {
  test(`paid refund exchanges from the named ${useLoose ? 'heap' : 'private stack'} then paid spot, and returns once`, () => {
    const { t, h, a, b, c, act, view } = refundRoom(useLoose)
    const before = [a, b, c].map(view)
    act(c, { k: 'fold' })
    const after = [a, b, c].map(view)
    expect(h.back?.exchanges).toHaveLength(useLoose ? 2 : 1)
    for (const [i, was] of before.entries()) {
      const now = after[i]
      let things = settle(unpacked(), was, 'look').things
      const initial = things
      const untouched = idsAt(things, `bet:${b}`)
      const story = steps(was, now)
      expect(story.map(s => s.act)).toEqual([
        'fold',
        'exchange',
        'exchange',
        'back',
        'turn',
        'say'
      ])
      const pairs = [
        [useLoose ? 'heap' : `stacks:${a}`, `bet:${a}`],
        [`bet:${c}`, `bet:${a}`]
      ]
      let nth = 0
      for (const scene of story) {
        const result = happen(things, scene.table, scene.act).at(-1)!
        expect(result.faults).toEqual([])
        const moved = result.moved.filter(m => !m.id.startsWith('card'))
        if (scene.act === 'exchange') {
          const [other, owner] = pairs[nth++]
          expect(new Set(moved.map(m => `${m.from}>${m.to}`))).toEqual(
            new Set([`${other}>${owner}`, `${owner}>${other}`])
          )
          expect(moved).toHaveLength(nth === 1 ? 6 : 11)
          expect(
            [
              ...trips(
                { moved, things: result.things },
                scene.act,
                scene.explicitExchange
              ).values()
            ].every(t => t.delay === 0 && !t.sound)
          ).toBe(true)
          for (const s of scene.table.hand!.seats)
            expect(E.worth(on(result.things, `bet:${s.id}`))).toBe(s.bet)
        }
        if (scene.act === 'back') {
          expect(moved).toHaveLength(10)
          expect(
            moved.every(m => m.from === `bet:${a}` && m.to === `stacks:${a}`)
          ).toBe(true)
        }
        things = result.things
        expect(idsAt(things, `bet:${b}`)).toEqual(untouched)
        expect(things.map(t => t.id)).toEqual(initial.map(t => t.id))
      }
      for (const [place, mix] of visiblePaid(now.hand!).places)
        expect(on(things, place)).toEqual(mix)
      for (const p of now.players)
        expect(on(things, `stacks:${p.id}`)).toEqual(p.has)
      // Repeating the view, or arriving directly, must not refund again.
      expect(steps(now, now).map(s => s.act)).toEqual(['say'])
      expect(steps(null, now).map(s => s.act)).toEqual(['look'])
      expect(settle(things, now, 'look').things).toEqual(things)
    }
    E.nextCard(t)
    const next = view(b)
    const sweep = steps(after[1], next)
    expect(sweep.map(s => s.act).slice(0, 2)).toEqual(['gather', 'card'])
    expect(sweep.some(s => s.act === 'back')).toBe(false)
  })
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('heard refund contacts follow the actual flights, and a direct recovered view is silent', () => {
  const { a, b, c, act, view } = refundRoom(true)
  vi.useFakeTimers()
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  const before = view(b)
  const table = createTable()
  const played: Sound[] = []
  const layout = layoutFor({ width: 1470, height: 800 }, [b, a, c, 'free:3'])
  const leave = listen(table.store, () => layout, {
    wake: vi.fn(),
    hush: vi.fn(),
    play: s => void played.push(s)
  })
  table.hear(before)
  vi.runAllTimers()
  act(c, { k: 'fold' })
  const after = view(b)
  table.hear(after)
  vi.runAllTimers()
  const chipContacts = played
    .flatMap(s => s.things)
    .filter(id =>
      table.store.getState().things.find(t => t.id === id && isChip(t))
    )
  expect(chipContacts).toHaveLength(6 + 11 + 10)
  played.length = 0
  table.hear(after)
  vi.runAllTimers()
  expect(played).toEqual([])
  leave()
  const recovered = createTable()
  const leaveRecovered = listen(recovered.store, () => layout, {
    wake: vi.fn(),
    hush: vi.fn(),
    play: s => void played.push(s)
  })
  recovered.hear(before)
  recovered.hear(after, false)
  vi.runAllTimers()
  expect(played).toEqual([])
  expect(recovered.store.getState().trips.size).toBe(0)
  expect(on(recovered.store.getState().things, `stacks:${a}`)).toEqual(
    after.players.find(p => p.id === a)?.has
  )
  leaveRecovered()

  // Catch up while the first exchange is still travelling. Only the already
  // completed contacts can have sounded; the cancelled trips never land.
  const interrupted = createTable()
  const leaveInterrupted = listen(interrupted.store, () => layout, {
    wake: vi.fn(),
    hush: vi.fn(),
    play: s => void played.push(s)
  })
  interrupted.hear(before)
  interrupted.hear(after)
  vi.advanceTimersByTime(1000)
  expect(interrupted.store.getState().soundAct).toBe('exchange')
  expect(interrupted.store.getState().trips.size).toBeGreaterThan(0)
  played.length = 0
  interrupted.hear(after, false)
  vi.runAllTimers()
  expect(played).toEqual([])
  expect(interrupted.store.getState().trips.size).toBe(0)
  expect(on(interrupted.store.getState().things, `stacks:${a}`)).toEqual(
    after.players.find(p => p.id === a)?.has
  )
  leaveInterrupted()
})

test('an accepted call with change from its own paid spot uses the actual new mix and the selected stack', () => {
  const room = roomWith([4, 3, 20], [4, 13, 20], E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  const a = turn()
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  const b = turn()
  act({ k: 'raise', to: 10, c: [0, 1, 0] })
  act({ k: 'call', c: [0, 1, 0] })
  expect(turn()).toBe(a)
  const before = structuredClone(room.said(b)!)
  const things = settle(unpacked(), before, 'look').things
  const red = chipsIn(things, `stacks:${a}`, 'red').find(c => c.spot === 9)!
  const otherColumn = chipsIn(things, `stacks:${a}`, 'red')
    .filter(c => c.spot >= 10)
    .map(c => c.id)
  const paid = idsAt(things, `bet:${a}`)
  const untouched = idsAt(things, `bet:${b}`)
  const source = sourceFor(E.columnsOf(t, a), { r0: 1 }, room.stackGeneration)
  act({ k: 'call', c: [0, 1, 0], source })
  expect(h.did).toMatchObject({
    c: [0, 1, 0],
    back: [0, 0, 6],
    put: [0, 1, 0],
    source: { r0: 1 }
  })
  const after = structuredClone(room.said(b)!)
  const story = steps(before, after)
  expect(story.map(s => s.act)).toEqual(['bet', 'say'])
  const payment = happen(things, story[0].table, story[0].act).at(-1)!
  expect(payment.faults).toEqual([])
  expect(payment.moved).toContainEqual({
    id: red.id,
    from: `stacks:${a}`,
    to: `bet:${a}`
  })
  expect(
    payment.moved
      .filter(m => m.from === `bet:${a}` && m.to === `stacks:${a}`)
      .map(m => m.id)
      .sort()
  ).toEqual([...paid].sort())
  expect(idsAt(payment.things, `bet:${b}`)).toEqual(untouched)
  expect(
    chipsIn(payment.things, `stacks:${a}`, 'red')
      .filter(c => c.spot >= 10)
      .map(c => c.id)
  ).toEqual(otherColumn)
  expect(on(payment.things, `bet:${a}`)).toEqual(h.did?.put)
  expect(on(payment.things, 'heap')).toEqual(on(things, 'heap'))
  expect(payment.things).toEqual(settle(payment.things, after, 'say').things)
})

test('the refund is separate from the last-street award even when private changes are also in the result', () => {
  const { h, a, b, c, act, view } = refundRoom(false, true)
  const before = view(b)
  let things = settle(unpacked(), before, 'look').things
  act(c, { k: 'fold' })
  expect(h.over).not.toBeNull()
  expect(h.back?.swaps).toHaveLength(1)
  const after = view(b)
  const story = steps(before, after)
  expect(story.map(s => s.act).slice(0, 6)).toEqual([
    'fold',
    'exchange',
    'exchange',
    'back',
    'gather',
    'turn'
  ])
  expect(story.filter(s => s.act === 'exchange')).toHaveLength(
    2 + h.over!.swaps.length - h.back!.swaps.length
  )
  expect(story.filter(s => s.act === 'back')).toHaveLength(1)
  for (const scene of story) {
    const result = happen(things, scene.table, scene.act).at(-1)!
    expect(result.faults).toEqual([])
    things = result.things
  }
  expect(on(things, `stacks:${a}`)).toEqual(
    E.plus(
      after.players.find(p => p.id === a)!.has,
      h.over!.got[a] ?? E.NONE,
      -1
    )
  )
  for (const [id, mix] of Object.entries(h.over!.got))
    expect(on(things, `won:${id}`)).toEqual(mix)
  expect(steps(after, after).map(s => s.act)).toEqual(['say'])
})

test('skipping the closed-round view cannot replay a refund whose record the deal cleared', () => {
  const { t, b, c, act, view } = refundRoom(false)
  const before = view(b)
  act(c, { k: 'fold' })
  expect(t.hand!.back?.swaps).toHaveLength(1)
  E.nextCard(t)
  const after = view(b)
  expect(after.hand!.back).toBeNull()
  expect(steps(before, after).map(s => s.act)).toEqual(['look'])
  let things = settle(unpacked(), before, 'look').things
  const direct = happen(things, after, 'look').at(-1)!
  expect(direct.faults).toEqual([])
  things = direct.things
  for (const [id, mix] of Object.entries(after.hand!.over!.got))
    expect(on(things, `won:${id}`)).toEqual(mix)
})

test('an old incomplete paid view takes the current allocation directly even with the same decision number', () => {
  // This is the captured old round-one state after its last-resort black exchange.
  const room = capturedRoundOne(true)
  const now = structuredClone(room.said('0')!)
  const old: Said = structuredClone(now)
  for (const s of old.hand!.seats)
    s.put = room.t.hand!.seats.find(q => q.id === s.id)!.put ?? E.NONE
  expect(visiblePaid(old.hand!).complete).toBe(false)
  expect(visiblePaid(now.hand!).complete).toBe(true)
  expect(steps(old, now).map(s => s.act)).toEqual(['look'])
  const first = settle(unpacked(), old, 'look').things
  const after = happen(first, now, 'look').at(-1)!
  expect(after.faults).toEqual([])
  for (const [place, mix] of visiblePaid(now.hand!).places)
    expect(on(after.things, place)).toEqual(mix)
  expect(trips(after, 'look').size).toBe(0)
})

test('an old terminal call with change cannot establish its paid mix after the sweep', () => {
  const room = roomWith(E.CASE, E.CASE, E.CASE)
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
  act({ k: 'raise', to: 3, c: [0, 0, 3] })
  while (!h.due) act({ k: 'call', c: [0, 0, 3] })
  E.nextCard(t)
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  const a = turn()
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  act({ k: 'raise', to: 10, c: [0, 1, 0] })
  act({ k: 'call', c: [0, 1, 0] })
  expect(turn()).toBe(a)
  const before = structuredClone(room.said(a)!)
  act({ k: 'call', c: [0, 1, 0] })
  const after = structuredClone(room.said(a)!)
  expect(after.hand!.over).not.toBeNull()
  expect(after.hand!.did).toMatchObject({
    id: a,
    c: [0, 1, 0],
    back: [0, 0, 6],
    put: [0, 1, 0]
  })
  expect(
    steps(before, after)
      .slice(0, 2)
      .map(s => s.act)
  ).toEqual(['bet', 'gather'])
  // The older wire omitted this pre-sweep field, leaving the exact historical mix unknown.
  delete after.hand!.did!.put
  expect(steps(before, after).map(s => s.act)).toEqual(['look'])
})
