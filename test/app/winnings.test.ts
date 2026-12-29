import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, spotOf, type Point } from '../../src/app/layout/spot.ts'
import { thingUnder } from '../../src/app/layout/under.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { dropButton } from '../../src/app/signs/buttons.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import type { Say } from '../../src/app/talk/talk.ts'
import { happen } from '../../src/app/things/settle.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, worthOf, type Chip } from '../../src/app/things/thing.ts'
import { createTouch } from '../../src/app/touch/touch.ts'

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
  const ids = f
    .heap()
    .map(c => c.id)
    .sort()
  f.touch.down(f.p(f.from))
  f.touch.up(f.p(f.from))
  expect(f.heap()).toHaveLength(0)
  expect(f.worthAt(`stacks:${f.winner}`)).toBe(600)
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
