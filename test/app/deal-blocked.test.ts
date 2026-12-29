import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { blockedDeal, lit } from '../../src/app/signs/lit.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { cardsIn } from '../../src/app/things/thing.ts'
import { targetAt } from '../../src/app/touch/target.ts'
import { createTouch } from '../../src/app/touch/touch.ts'
import type { Say } from '../../src/app/talk/talk.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { whyNot } from '../../src/app/words/words.ts'
import type { Said } from '../../src/app/things/said.ts'

/** This wire situation is exercised by the core's historical no-ante Room test.
 * The table can fund its players but has no white chips for the antes.
 */
function startView(me: string, blocked: boolean): Said {
  const table = E.newTable()
  for (const [id, has] of [
    ['E', [1, 0, 0]],
    ['C', [4, 3, 0]],
    ['D', [1, 0, 0]],
    ...(!blocked ? [['A', [0, 6, 80]]] : [])
  ] as [string, E.Chips][]) {
    E.sit(table, id, id)
    Object.assign(E.player(table, id), { has, chips: E.worth(has) })
  }
  table.dealer = 'E'
  return {
    ...saidTo(me, table),
    deal: !blocked && me === 'E',
    ...(blocked ? { dealBlocked: 'change' as const } : {})
  }
}

function atTable(view: Said) {
  const game = createTable()
  game.hear(view)
  const state = game.store.getState
  const layout = layoutFor({ width: 1470, height: 800 }, seatedAround(view))
  const deck = cardsIn(state().things, 'deck').at(-1)!
  const box = spotOf(layout, deck, aroundOf(state(), deck))
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  return { game, state, layout, deck, point }
}

test('blocked ante: no false Deal, loose deck, or waiting signal in any seated view', () => {
  for (const id of ['E', 'C', 'D']) {
    const view = startView(id, true)
    const { game, state, deck, point, layout } = atTable(view)
    expect(buttons(state())).toEqual([])
    expect(lit(view, false)).toEqual([])
    expect(aroundOf(state(), deck).looseDeck).toBeUndefined()
    expect(targetAt(state(), layout, point)).toBeNull()
    if (id === 'E') {
      const reason = blockedDeal(state())!
      expect(reason).toEqual({ why: 'ante needs change' })
      expect(whyNot(en, reason, name => name)).toBe('Need change for the ante')
      expect(whyNot(ko, reason, name => name)).toBe(
        '흰 칩을 준비해야 시작할 수 있어요'
      )
      expect(blockedDeal({ ...state(), quiet: true })).toBeNull()
    } else expect(blockedDeal(state())).toBeNull()
    game.stop()
  }
})

test('an older unconfirmed exchange does not hide the current ante blocker', () => {
  const { game, state } = atTable(startView('E', true))
  const pending = {
    quote: {
      t: 'exchange' as const,
      with: 'C',
      from: 'E',
      seq: 0,
      no: null,
      c: [1, 0, 0] as E.Chips,
      back: [0, 5, 0] as E.Chips
    },
    news: 0,
    at: null,
    ids: new Set<string>(),
    sent: true,
    answered: false,
    uncertain: true
  }
  expect(blockedDeal({ ...state(), pendingExchange: pending })).toEqual({
    why: 'ante needs change'
  })
  expect(
    blockedDeal({
      ...state(),
      pendingExchange: { ...pending, uncertain: false }
    })
  ).toBeNull()
  game.stop()
})

test('the same keeper can deal again once the wire supplies a legal next hand', () => {
  const view = startView('E', false)
  const { game, state, layout, point, deck } = atTable(view)
  expect(blockedDeal(state())).toBeNull()
  expect(buttons(state())).toMatchObject([{ is: 'deal' }])
  expect(lit(view, false)).toEqual(['E'])
  expect(aroundOf(state(), deck).looseDeck).toBe(deck.spot)
  expect(targetAt(state(), layout, point)?.is).toBe('deck')

  // A pointer already holding the deck must not fire a stale deal.
  const sent: Say[] = []
  const touch = createTouch({
    table: game,
    layout: () => layout,
    say: action => sent.push(action)
  })
  const pointer = { ...point, by: 'mouse' as const, id: 1 }
  expect(touch.down(pointer)).toBe(true)
  game.store.setState({ table: startView('E', true) })
  touch.up(pointer)
  expect(sent).toEqual([])
  expect(blockedDeal(state())).toEqual({ why: 'ante needs change' })
  game.stop()
})

test('a due card in the current hand is distinct from the ante for a future hand', () => {
  const table = E.newTable()
  E.sit(table, 'E', 'E')
  E.sit(table, 'C', 'C')
  E.deal(table, () => 0, 0, 'E')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  expect(table.hand!.due).toBe(true)
  const view = { ...saidTo('E', table), dealBlocked: 'change' as const }
  const { game, state, deck, layout, point } = atTable(view)
  expect(blockedDeal(state())).toBeNull()
  expect(buttons(state())).toMatchObject([{ is: 'deal' }])
  expect(lit(view, false)).toEqual(['E'])
  expect(aroundOf(state(), deck).looseDeck).toBe(deck.spot)
  expect(targetAt(state(), layout, point)?.is).toBe('deck')
  game.stop()
})
