import { afterEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { cardSpot } from '../../src/app/layout/spot.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { cardsIn, chipsIn } from '../../src/app/things/thing.ts'
import { createTouch, type Pointer } from '../../src/app/touch/touch.ts'
import { saidTo } from './evening.ts'

function tableWithFour(dealer = 'me') {
  vi.useFakeTimers()
  const game = E.newTable()
  const players = ['me', 'Ann', 'Ben', 'Cleo']
  players.forEach(p => E.sit(game, p, p))
  game.dealer = dealer
  const table = createTable()
  const observer = createTable()
  table.hear(saidTo('me', game))
  observer.hear(saidTo('Ann', game))
  const layout = () => layoutFor({ width: 402, height: 681 }, players)
  const say = vi.fn(() => {
    E.deal(game, n => n - 1, 0, dealer)
    table.hear(saidTo('me', game))
    observer.hear(saidTo('Ann', game))
  })
  const touch = createTouch({ table, layout, say })
  const s = table.store.getState()
  const card = cardsIn(s.things, 'deck').at(-1)!
  const home = cardSpot(layout(), card, aroundOf(s, card))
  return { game, table, observer, layout, card, home, say, touch }
}
afterEach(() => vi.useRealTimers())

test.each(['finger', 'mouse'] as const)(
  'deal.by-pulling: %s can return the top card without dealing',
  by => {
    const { game, table, observer, card, home, say, touch, layout } =
      tableWithFour()
    // Grip toward the right edge: the fingertip can leave the source even while the card is over it.
    const at: Pointer = {
      x: home.x + home.width * 0.9,
      y: home.y + home.height / 2,
      by,
      id: 1
    }
    const before = [table, observer].map(t => t.store.getState().things)
    const away = { ...at, x: at.x - 120 }
    const back = { ...at, x: at.x + 9 }
    expect(touch.down(at)).toBe(true)
    touch.move(away)
    expect(
      cardSpot(layout(), card, aroundOf(table.store.getState(), card)).x
    ).toBe(home.x - 120)
    touch.move(back)
    touch.up(back)
    expect(say).not.toHaveBeenCalled()
    expect(game.hand).toBeNull()
    expect(table.store.getState().trips.get(card.id)?.sound).toBe('silent')
    vi.runAllTimers()
    expect([table, observer].map(t => t.store.getState().things)).toEqual(
      before
    )
    expect([table, observer].map(t => t.store.getState().soundAct)).toEqual([
      null,
      null
    ])
    expect(table.store.getState().table?.deal).toBe(true)

    // A fresh pull released clear of the deck deals once on both views.
    expect(touch.down(at)).toBe(true)
    touch.move(away)
    touch.up(away)
    vi.runAllTimers()
    expect(say).toHaveBeenCalledExactlyOnceWith({ t: 'deal' })
    expect(game.players.map(p => p.chips)).toEqual([299, 299, 299, 299])
    for (const seen of [table, observer]) {
      const { things } = seen.store.getState()
      expect(cardsIn(things, 'deck')).toHaveLength(36)
      expect(chipsIn(things, 'heap')).toHaveLength(4)
    }
  }
)

test('deal.by-pulling: cancelling the browser gesture or losing the right to deal says nothing', () => {
  const { game, table, card, home, say, touch, layout } = tableWithFour()
  const at: Pointer = {
    x: home.x + home.width / 2,
    y: home.y + home.height / 2,
    by: 'finger',
    id: 1
  }
  const away = { ...at, x: at.x - 120 }
  expect(touch.down(at)).toBe(true)
  touch.move(away)
  touch.cancel(at.id)
  vi.runAllTimers()
  expect(say).not.toHaveBeenCalled()
  expect(
    cardSpot(layout(), card, aroundOf(table.store.getState(), card))
  ).toEqual(home)
  expect(touch.down(at)).toBe(true)
  touch.move(away)
  game.dealer = 'Ann'
  table.hear(saidTo('me', game))
  vi.runAllTimers()
  touch.up(away)
  vi.runAllTimers()
  expect(say).not.toHaveBeenCalled()
  expect(table.store.getState().hand).toBeNull()
  expect(game.hand).toBeNull()
  const current = cardSpot(
    layout(),
    card,
    aroundOf(table.store.getState(), card)
  )
  expect(
    touch.down({
      ...at,
      x: current.x + current.width / 2,
      y: current.y + current.height / 2
    })
  ).toBe(false)
})

test('deal.by-pulling: a fresh tap still deals once', () => {
  const { home, say, touch } = tableWithFour()
  const at: Pointer = {
    x: home.x + home.width / 2,
    y: home.y + home.height / 2,
    by: 'finger',
    id: 1
  }
  expect(touch.down(at)).toBe(true)
  touch.up(at)
  vi.runAllTimers()
  expect(say).toHaveBeenCalledExactlyOnceWith({ t: 'deal' })
})
