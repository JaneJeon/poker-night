import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, spotOf, type Point } from '../../src/app/layout/spot.ts'
import { thingUnder } from '../../src/app/layout/under.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { SHIFTS } from '../../src/app/pace/trips.ts'
import { buttons, dropButton } from '../../src/app/signs/buttons.ts'
import { labels } from '../../src/app/signs/labels.ts'
import { lit } from '../../src/app/signs/lit.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import type { Say } from '../../src/app/talk/talk.ts'
import { happen } from '../../src/app/things/settle.ts'
import type { Said } from '../../src/app/things/said.ts'
import {
  cardsIn,
  chipsIn,
  worthOf,
  type Chip
} from '../../src/app/things/thing.ts'
import { createTouch } from '../../src/app/touch/touch.ts'
import { winnerResultRoom } from '../winner-result-fixture.ts'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function finishedHand() {
  const t = E.newTable()
  E.sit(t, 'one', 'One')
  E.sit(t, 'two', 'Two')
  E.deal(t, () => 0, 0, 'one')
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => t.hand!.seats[t.hand!.turn].id
  E.act(t, turn(), { k: 'check' })
  E.act(t, turn(), { k: 'check' })
  E.nextCard(t)
  const raises = turn()
  E.act(t, raises, { k: 'raise', to: E.options(t, raises)!.max })
  E.act(t, turn(), { k: 'call' })
  E.nextCard(t)
  const winner = t.hand!.over!.win
  const other = t.players.find(p => p.id !== winner)!.id
  expect(t.hand!.over!.gain[winner]).toBe(600)
  return { t, winner, other }
}
function seen(t: E.Table, me: string): Said {
  return structuredClone({
    ...E.view(t, me, () => true),
    me,
    deal: false,
    skipIn: {}
  })
}
function atWonHeap() {
  const { t, winner, other } = finishedHand()
  const table = createTable()
  const said = seen(t, winner)
  table.hear(said)
  const state = () => table.store.getState()
  const layout = layoutFor({ width: 440, height: 728 }, seatedAround(said))
  const heap = () => chipsIn(state().things, `won:${winner}`)
  const hit = heap()
    .map(c => spotOf(layout, c, aroundOf(state(), c)))
    .sort((a, b) => b.z - a.z)[0]
  const from = { x: hit.x + hit.width / 2, y: hit.y + hit.height / 2 }
  const chip = thingUnder(
    layout,
    state().things,
    from,
    aroundOf(state(), null)
  ) as Chip
  expect(chip.place).toBe(`won:${winner}`)
  const sent: Say[] = []
  const touch = createTouch({
    table,
    layout: () => layout,
    say: s => sent.push(s)
  })
  const p = (point: Point) => ({ id: 1, by: 'mouse' as const, ...point })
  const worthAt = (place: Chip['place']) =>
    worthOf(chipsIn(state().things, place))
  const land = chipSpot(
    layout,
    { place: `stacks:${other}`, kind: 'white', spot: 0 },
    aroundOf(state(), null)
  )
  const dest = { x: land.x + land.width / 2, y: land.y + land.height / 2 }
  return {
    t,
    winner,
    other,
    table,
    state,
    heap,
    chip,
    from,
    dest,
    touch,
    p,
    sent,
    worthAt
  }
}

test('end.won-heap-can-be-stacked: a tap collects the same chips, and asks the shared table to record collection', () => {
  const f = atWonHeap()
  const result = () =>
    labels(f.state().table!, false).filter(l => l.word.say === 'won')
  expect(result()).toEqual([
    { at: 'won', who: f.winner, word: { say: 'won', n: 600 } }
  ])
  const ids = f
    .heap()
    .map(c => c.id)
    .sort()
  f.touch.down(f.p(f.from))
  f.touch.up(f.p(f.from))
  expect(f.heap()).toHaveLength(0)
  expect(f.worthAt(`stacks:${f.winner}`)).toBe(600)
  expect(result()).toHaveLength(1)
  expect(
    chipsIn(f.state().things, `stacks:${f.winner}`)
      .map(c => c.id)
      .sort()
  ).toEqual(ids)
  expect(f.sent).toEqual([{ t: 'stack', no: f.t.hand!.no }])
  E.stackWinnings(f.t, f.winner)
  f.table.hear(seen(f.t, f.winner))
  vi.runAllTimers()
  expect(f.heap()).toHaveLength(0)
  expect(f.worthAt(`stacks:${f.winner}`)).toBe(600)
  expect(result()).toEqual([
    { at: 'result', who: f.winner, word: { say: 'won', n: 600 } }
  ])
})

test('out.lend-by-carrying: a chip taken from the heap can be lent, and the rest stack once', () => {
  const f = atWonHeap()
  f.touch.down(f.p(f.from))
  f.touch.move(f.p(f.dest))
  expect(f.heap()).toHaveLength(0)
  expect(chipsIn(f.state().things, 'fingers').map(c => c.id)).toEqual([
    f.chip.id
  ])
  const amount = f.worthAt('fingers')
  expect(f.worthAt(`stacks:${f.winner}`)).toBe(600 - amount)
  expect(dropButton(f.state())?.is).toBe('lend')
  f.touch.up(f.p(f.dest))
  const c = E.NONE.map(
    (_, i) => +(i === ['black', 'red', 'white'].indexOf(f.chip.kind))
  ) as E.Chips
  expect(f.sent).toEqual([
    { t: 'stack', no: f.t.hand!.no },
    { t: 'lend', to: f.other, c, fromWon: f.t.hand!.no }
  ])
  expect(f.worthAt(`stacks:${f.other}`)).toBe(amount)
})

test('a combined collection and lend is played on the other seat as two physical movements', () => {
  const { t, winner, other } = finishedHand()
  const before = seen(t, other)
  const table = createTable()
  table.hear(before)
  const payout = structuredClone(t.hand!.over)
  E.lend(t, winner, other, [1, 0, 0], true)
  const after = seen(t, other)
  const story = steps(before, after)
  expect(story.map(s => s.act)).toEqual(['stack', 'lend'])
  let things = table.store.getState().things
  for (const step of story)
    for (const scene of happen(things, step.table, step.act)) {
      expect(scene.faults).toEqual([])
      things = scene.things
    }
  expect(worthOf(chipsIn(things, `stacks:${winner}`))).toBe(550)
  expect(worthOf(chipsIn(things, `stacks:${other}`))).toBe(50)
  expect(chipsIn(things, `won:${winner}`)).toHaveLength(0)
  expect(t.hand!.over).toEqual({ ...payout, stacked: [winner] })
})

test('back.still-table-tells: each winner has one result after their heap is collected, even with a different dealer', () => {
  const { room, tokens } = winnerResultRoom()
  const result = (t: Said) => labels(t, false).filter(l => l.word.say === 'won')
  const view = () => room.said(tokens[2])!
  const no = room.t.hand!.no
  expect(room.t.hand!.over?.gain).toEqual({ a: 31, b: 182 })
  expect(E.total(room.t)).toEqual([16, 32, 80])
  expect(result(view())).toEqual([
    { at: 'won', who: 'a', word: { say: 'won', n: 31 } },
    { at: 'won', who: 'b', word: { say: 'won', n: 182 } }
  ])
  expect(room.take(tokens[0], { t: 'stack', no })).toBe(true)
  expect(result(view())).toEqual([
    { at: 'result', who: 'a', word: { say: 'won', n: 31 } },
    { at: 'won', who: 'b', word: { say: 'won', n: 182 } }
  ])
  expect(room.take(tokens[1], { t: 'stack', no })).toBe(true)
  delete room.heard[`${tokens[0]} browser`]
  delete room.heard[`${tokens[1]} browser`]
  const back = view()
  expect(back.dealer).toBe('c')
  expect(lit(back, false)).toEqual(['c'])
  expect(result(back)).toEqual([
    { at: 'result', who: 'a', word: { say: 'won', n: 31 } },
    { at: 'result', who: 'b', word: { say: 'won', n: 182 } }
  ])
  expect(back.players.find(p => p.id === 'b')?.chips).toBe(481)
  const settled = createTable()
  settled.hear(back)
  const things = settled.store.getState().things
  expect(chipsIn(things, 'won:b')).toHaveLength(0)
  expect(worthOf(chipsIn(things, 'stacks:b'))).toBe(481)
  expect(room.take(tokens[2], { t: 'deal', v: room.t.v })).toBe(true)
  expect(result(view())).toEqual([])
})

test('end.won-heap-can-be-stacked: the amount remains after a fold win, and starts only once the payout is recorded', () => {
  const t = E.newTable()
  E.sit(t, 'a', 'A')
  E.sit(t, 'b', 'B')
  E.deal(t, () => 0, 0, 'a')
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'fold' })
  const { win, gain } = t.hand!.over!
  const result = (view: Said) =>
    labels(view, false).filter(l => l.word.say === 'won')
  expect(result(seen(t, win))).toEqual([
    { at: 'won', who: win, word: { say: 'won', n: gain[win] } }
  ])
  const reading = seen(t, win)
  reading.hand!.over!.got = {}
  expect(result(reading)).toEqual([])
  E.stackWinnings(t, win)
  expect(result(seen(t, win))).toEqual([
    { at: 'result', who: win, word: { say: 'won', n: gain[win] } }
  ])
})

test('deck.loose-means-deal: the next action waits until the new keeper receives the deck', () => {
  const { room, tokens } = winnerResultRoom()
  const no = room.t.hand!.no
  for (const token of tokens.slice(0, 2)) room.take(token, { t: 'stack', no })
  delete room.heard[`${tokens[0]} browser`]
  const before = room.said(tokens[2])!
  expect(before.dealer).toBe('b')
  const table = createTable()
  table.hear(before)
  delete room.heard[`${tokens[1]} browser`]
  const after = room.said(tokens[2])!
  expect(after.dealer).toBe('c')
  expect(after.deal).toBe(true)
  expect(steps(before, after).map(s => s.act)).toEqual(['deck', 'say'])
  table.hear(after)
  const state = () => table.store.getState()
  expect(state().quiet).toBe(true)
  expect(state().table?.dealer).toBe('c')
  expect([...state().trips.keys()]).toEqual(
    cardsIn(state().things, 'deck').map(c => c.id)
  )
  expect([...state().trips.values()].every(t => t.ms === SHIFTS)).toBe(true)
  expect(buttons(state())).toEqual([])
  expect(lit(state().table!, state().quiet)).toEqual([])
  expect(aroundOf(state(), null).looseDeck).toBeUndefined()
  vi.advanceTimersByTime(SHIFTS - 1)
  expect(buttons(state())).toEqual([])
  vi.advanceTimersByTime(1)
  expect(state().trips.size).toBe(0)
  expect(state().quiet).toBe(false)
  expect(buttons(state()).map(b => b.is)).toEqual(['next hand'])
  expect(lit(state().table!, state().quiet)).toEqual(['c'])
  expect(aroundOf(state(), null).looseDeck).toBeDefined()
})

test('a returning main winner can receive the deck without offering the intermediate keeper a deal', () => {
  const { room, tokens } = winnerResultRoom()
  delete room.heard[`${tokens[0]} browser`]
  const table = createTable()
  table.hear(room.said(tokens[2])!)
  delete room.heard[`${tokens[1]} browser`]
  table.hear(room.said(tokens[2])!)
  vi.advanceTimersByTime(SHIFTS / 2)
  room.heard[`${tokens[0]} browser`] = room.now
  table.hear(room.said(tokens[2])!)
  vi.advanceTimersByTime(SHIFTS / 2)
  const state = () => table.store.getState()
  expect(state().quiet).toBe(true)
  expect(buttons(state())).toEqual([])
  vi.runAllTimers()
  expect(state().table?.dealer).toBe('a')
  expect(state().quiet).toBe(false)
  expect(buttons(state())).toEqual([])
  expect(lit(state().table!, state().quiet)).toEqual(['a'])
})
