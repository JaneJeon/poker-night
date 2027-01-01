import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { expect, test, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { choices } from '../../src/app/signs/choices.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { createTable } from '../../src/app/state/play.ts'
import { Choices } from '../../src/app/table/Choices.tsx'
import { seatedAround, Table } from '../../src/app/table/Table.tsx'
import { WordsContext } from '../../src/app/table/words.ts'
import { written } from '../../src/app/table/written.ts'
import {
  layOut,
  stackFromTop,
  take,
  takeBack
} from '../../src/app/things/hand.ts'
import { chipsIn, worthOf, type Kind } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'

const ACTOR = 'me'
const RAISER = '~0'
const screens = [
  { width: 1470, height: 800 },
  { width: 402, height: 681 }
]
const current = (t: E.Table) => t.hand!.seats[t.hand!.turn].id
const check = (t: E.Table) => E.act(t, current(t), { k: 'check' })

function returning(short = false) {
  const t = E.newTable()
  for (const [id, name] of [
    [ACTOR, '~me'],
    [RAISER, '~1'],
    ['~1', '~2'],
    ['~2', '~3']
  ])
    E.sit(t, id, name)
  if (short) {
    // An uneven but conserved starting stack, as after previous hands.
    const [me, other] = t.players
    const surplus = E.plus(me.has, [0, 0, 8], -1)
    me.has = [0, 0, 8]
    me.chips = 8
    other.has = E.plus(other.has, surplus)
    other.chips = E.worth(other.has)
  }
  E.deal(t, n => n - 1, 0, ACTOR)
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  while (!t.hand!.due) check(t)
  E.nextCard(t)
  while (current(t) !== ACTOR) check(t)
  E.act(t, ACTOR, { k: 'raise', to: 2, c: [0, 0, 2] })
  expect(current(t)).toBe(RAISER)
  E.act(t, RAISER, { k: 'raise', to: 13, c: [0, 1, 3] })
  while (current(t) !== ACTOR) E.act(t, current(t), { k: 'call' })
  return t
}

function seen(t: E.Table, me: string) {
  const table = createTable()
  table.hear({ ...E.view(t, me, () => true), me, deal: false }, false)
  table.stop()
  return table
}

test('other.bet-by-their-chips, owe.outline-is-exact, back.last-acts-stand: paid 2 and additional 11 before staging, undoing and calling', () => {
  const t = returning()
  const actor = seen(t, ACTOR)
  const observer = seen(t, RAISER)
  const initial = structuredClone(t)
  const paidIds = chipsIn(actor.store.getState().things, `bet:${ACTOR}`).map(
    c => c.id
  )
  const stage = (kind: Kind) => {
    const { things } = actor.store.getState()
    const [chip] = stackFromTop(things, ACTOR, kind, 0)
    actor.store.setState({ things: layOut(take(things, [chip])) })
    return chip.id
  }
  function both(
    paid: number,
    laid: number,
    missing: number,
    mix: E.Chips,
    called = false
  ) {
    for (const [table, mine] of [
      [actor, true],
      [observer, false]
    ] as const) {
      const state = table.store.getState()
      const location = `bet:${ACTOR}`
      expect(worthOf(chipsIn(state.things, `bet:${ACTOR}`))).toBe(paid)
      expect(worthOf(chipsIn(state.things, 'cloth'))).toBe(mine ? laid : 0)
      expect(
        outlines(state.table!, state.things).find(o => o.place === location)
      ).toEqual(
        (!called ? missing : 0)
          ? { of: 'chips', place: location, chips: mix }
          : undefined
      )
      expect(chipsIn(state.things, `bet:${ACTOR}`).map(c => c.id)).toEqual(
        expect.arrayContaining(mine ? paidIds : [])
      )
      for (const screen of screens) {
        const layout = layoutFor(screen, seatedAround(state.table))
        for (const [words, bet, call, button] of [
          [en, 'Bet 2', 'Called', 'Call 11'],
          [ko, '베팅 2', '콜', '콜 11']
        ] as const) {
          const expected = {
            [`did ${ACTOR}`]: called ? call : bet,
            [`owe ${ACTOR}`]: called || !missing ? null : `+${missing}`,
            cloth: mine && laid ? String(laid) : null
          }
          const labels = written({
            layout,
            table: state.table!,
            things: state.things,
            quiet: state.quiet,
            words,
            hand: state.hand,
            target: state.target,
            landed: place => chipsIn(state.things, place)
          })
          const dom = new JSDOM(
            renderToStaticMarkup(
              createElement(
                WordsContext,
                { value: words },
                createElement(
                  Table,
                  {
                    table: { ...table, store: createStore(() => state) },
                    screen
                  },
                  createElement(Choices, { say: async () => {} })
                )
              )
            )
          ).window.document
          for (const [key, value] of Object.entries(expected)) {
            expect(labels.find(w => w.key === key)?.text ?? null).toBe(value)
            expect(
              dom.querySelector(`[data-for="${key}"]`)?.textContent ?? null
            ).toBe(value)
          }
          const buttons = [...dom.querySelectorAll('.buttons button')].map(
            b => b.textContent
          )
          expect(buttons.some(text => text?.startsWith(button))).toBe(
            mine && !called
          )
        }
      }
    }
  }
  both(2, 0, 11, [0, 1, 1])
  const red = stage('red')
  both(2, 10, 11, [0, 1, 1])
  stage('white')
  both(2, 11, 11, [0, 1, 1])
  actor.store.setState(s => ({ things: takeBack(s.things, ACTOR, 'white') }))
  both(2, 10, 11, [0, 1, 1])
  expect(t).toEqual(initial)
  const choice = choices(actor.store.getState()).find(
    c => c.says.is === 'call'
  )!
  expect(choice.hears).toMatchObject({
    t: 'act',
    move: { k: 'call', c: [0, 1, 1] }
  })
  if (choice.hears.t !== 'act') throw new Error('Expected a call')
  E.act(t, ACTOR, choice.hears.move)
  // Let each store play the actual accepted action, including the laid-out chip.
  vi.useFakeTimers()
  try {
    for (const [table, me] of [
      [actor, ACTOR],
      [observer, RAISER]
    ] as const) {
      table.hear({ ...E.view(t, me, () => true), me, deal: false })
      vi.runAllTimers()
      table.stop()
    }
  } finally {
    vi.useRealTimers()
  }
  expect(t.hand!.seats.find(s => s.id === ACTOR)).toMatchObject({
    bet: 13,
    last: { k: 'call', n: 13 }
  })
  both(13, 0, 0, E.NONE, true)
  expect(
    chipsIn(actor.store.getState().things, `bet:${ACTOR}`).map(c => c.id)
  ).toContain(red)
})

test('owe.less-than-you-have: a short stack shows only the five chips it can still pay', () => {
  const t = returning(true)
  for (const viewer of [ACTOR, RAISER]) {
    const table = seen(t, viewer)
    const state = table.store.getState()
    for (const screen of screens)
      for (const words of [en, ko]) {
        const labels = written({
          layout: layoutFor(screen, seatedAround(state.table)),
          table: state.table!,
          things: state.things,
          quiet: false,
          words,
          hand: state.hand,
          target: state.target,
          landed: place => chipsIn(state.things, place)
        })
        expect(labels.find(w => w.key === `owe ${ACTOR}`)?.text).toBe('+5')
        expect(labels.find(w => w.key === `did ${ACTOR}`)?.text).toBe(
          words === en ? 'Bet 2' : '베팅 2'
        )
      }
    expect(outlines(state.table!, state.things)).toContainEqual({
      of: 'chips',
      place: `bet:${ACTOR}`,
      chips: [0, 0, 5]
    })
    expect(
      choices(state).some(c => c.says.is === 'all in' && c.says.n === 5)
    ).toBe(viewer === ACTOR)
  }
})
