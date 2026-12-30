import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { AT_REST, chipSpot } from '../../src/app/layout/spot.ts'
import { visibleOutlines } from '../../src/app/signs/outlines.ts'
import { createTable } from '../../src/app/state/play.ts'
import type { TableState } from '../../src/app/state/state.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { written } from '../../src/app/table/written.ts'
import { layOut, take } from '../../src/app/things/hand.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, worthOf } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { labels } from '../../src/app/signs/labels.ts'
import { dice, NAMES, saidTo } from './evening.ts'

const turn = (table: E.Table) => table.hand!.seats[table.hand!.turn].id

test.each([300, 60])(
  'first.label-by-name: with Ben starting on %i chips, hide the first-bettor label when betting is over for the hand',
  chips => {
    const table = E.newTable()
    E.sit(table, 'a', 'Ann')
    E.sit(table, 'b', 'Ben')
    // Give Ben a different starting stack to cover one player still having chips.
    const ben = E.player(table, 'b')
    ben.has = [0, 0, chips]
    ben.chips = chips
    E.deal(table, dice(1))
    for (const seat of table.hand!.seats)
      E.pick(table, seat.id, seat.down.slice(0, 2))

    const expectLabels = (visible: boolean) => {
      for (const me of ['a', 'b']) {
        const view = saidTo(me, table)
        const words = labels(view, false)
        expect(words.filter(l => l.word.say === 'first')).toEqual(
          visible
            ? [{ at: 'name', who: view.hand!.lead, word: { say: 'first' } }]
            : []
        )
        if (view.hand!.street && !view.hand!.over)
          expect(words).toContainEqual({
            at: 'strip',
            who: null,
            word: { say: 'round', round: view.hand!.street }
          })
      }
    }

    expectLabels(false) // Before the first betting round.
    E.nextCard(table)
    expectLabels(true)
    while (!table.hand!.due) E.act(table, turn(table), { k: 'check' })
    expectLabels(true) // The pause before the next deal is still part of ordinary betting.
    E.nextCard(table)
    expectLabels(true)
    const bettor = turn(table)
    E.act(table, bettor, { k: 'raise', to: E.options(table, bettor)!.max })
    expectLabels(true) // Someone still has to call the all-in bet.
    E.act(table, turn(table), { k: 'call' })
    expect(table.hand!.faceUp).toBe(true)
    expect(table.hand!.over).toBeNull()
    expect(table.players.filter(p => p.chips).length).toBe(
      chips === 300 ? 0 : 1
    )
    expectLabels(false) // The dealer still has one card to deal, but nobody can bet.
    E.nextCard(table)
    expectLabels(false) // The finished hand has no first bettor either.
  }
)

function heard(said: Said): TableState {
  const table = createTable()
  table.hear(said)
  const state = table.store.getState()
  table.stop()
  return state
}

const ME = 'p0'
const screens = [
  { width: 402, height: 681 },
  { width: 1470, height: 800 }
]

function callTable(amount: number) {
  const table = E.newTable()
  for (let i = 0; i < 4; i++) E.sit(table, `p${i}`, NAMES[i])
  E.deal(table, n => n - 1, 0, ME)
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  const current = () => table.hand!.seats[table.hand!.turn].id
  const check = () => E.act(table, current(), { k: 'check' })
  E.nextCard(table)
  while (!table.hand!.due) check()
  E.nextCard(table)
  while (current() !== ME) check()
  check()
  E.act(table, current(), { k: 'raise', to: amount })
  while (current() !== ME) E.act(table, current(), { k: 'call' })
  return table
}

const layout = (s: TableState, screen: (typeof screens)[number]) =>
  layoutFor(screen, seatedAround(s.table))

const due = (s: TableState, screen: (typeof screens)[number]) =>
  written({
    layout: layout(s, screen),
    table: s.table!,
    things: s.things,
    hand: s.hand,
    target: s.target,
    quiet: s.quiet,
    words: en,
    worth: place => worthOf(chipsIn(s.things, place))
  }).find(w => w.key === `did ${ME}`)

test('the amount due labels the Call outline, not a carried raise or an observer’s seat', () => {
  const table = callTable(3)
  const state = heard(saidTo(ME, table))
  const red = chipsIn(state.things, `stacks:${ME}`, 'red').at(-1)!
  const carrying: TableState = {
    ...state,
    things: take(state.things, [red]),
    hand: {
      pointer: 1,
      by: 'mouse',
      grip: { is: 'chips', kind: 'red', stack: 0 },
      start: { x: 100, y: 100 },
      at: { x: 200, y: 100 },
      moved: true
    }
  }
  const visible = visibleOutlines(carrying)
  expect(visible.stacks.get(`bet:${ME}`)).toEqual([0, 1, 0])
  expect(visible.awaited.some(o => o.place === `bet:${ME}`)).toBe(false)
  const staged = { ...state, things: layOut(carrying.things) }
  expect(visibleOutlines(staged).stacks.has(`bet:${ME}`)).toBe(false)
  const observer = heard({
    ...E.view(table, null, () => true),
    me: null,
    deal: false
  })
  for (const screen of screens) {
    const box = layout(state, screen).mine.word
    expect(due(state, screen)?.text).toBe('3')
    expect(due(state, screen)?.y).toBeGreaterThan(box.y)
    expect(due(carrying, screen)).toBeUndefined()
    expect(due(staged, screen)).toBeUndefined()
    expect(due(observer, screen)).toMatchObject({
      text: '3',
      x: box.x,
      y: box.y
    })
  }
})

test('the amount due stays above the tallest outlined stack when all white chips are laid out for Call', () => {
  const table = callTable(19)
  const state = heard(saidTo(ME, table))
  const whites = chipsIn(state.things, `stacks:${ME}`, 'white')
  expect(whites).toHaveLength(19)
  const laid = { ...state, things: layOut(take(state.things, whites)) }
  const place = `bet:${ME}` as const
  expect(visibleOutlines(laid).stacks.get(place)).toEqual([0, 0, 19])
  for (const screen of screens) {
    const l = layout(laid, screen)
    const label = due(laid, screen)!
    const boxes = whites.map((_, spot) =>
      chipSpot(l, { place, kind: 'white', spot }, AT_REST)
    )
    const left = Math.min(...boxes.map(b => b.x))
    const right = Math.max(...boxes.map(b => b.x + b.width))
    const top = Math.min(...boxes.map(b => b.y))
    expect(label.text).toBe('19')
    expect(label.x + label.width / 2).toBeCloseTo((left + right) / 2)
    expect(top - label.y - label.height).toBeCloseTo(l.mine.bet.size * 0.14)
  }
})
