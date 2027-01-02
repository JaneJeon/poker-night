import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { groundBox } from '../../src/app/layout/under.ts'
import { visibleOutlines } from '../../src/app/signs/outlines.ts'
import { createTable } from '../../src/app/state/play.ts'
import type { Hand } from '../../src/app/state/grip.ts'
import { carriedTo } from '../../src/app/state/target.ts'
import { cardsIn, chipsIn, type Things } from '../../src/app/things/thing.ts'
import {
  layOut,
  moveCard,
  stackFromTop,
  take,
  takeBack
} from '../../src/app/things/hand.ts'
import { dropChips, returnChips } from '../../src/app/touch/drop.ts'
import { onSecondRound, saidTo } from './evening.ts'

const me = 'me'
const bet = 'bet:me'
const screen = { width: 402, height: 681 }

test('chip.outline-where-it-can-go: carrying an invalid partial call removes the idle quote until return', () => {
  const game = onSecondRound()
  const current = () => game.hand!.seats[game.hand!.turn].id
  E.act(game, me, { k: 'raise', to: 2, c: [0, 0, 2] })
  E.act(game, current(), { k: 'raise', to: 13, c: [0, 1, 3] })
  while (current() !== me) E.act(game, current(), { k: 'call' })
  const table = createTable()
  table.hear(saidTo(me, game), false)
  const state = table.store.getState
  const said = state().table!
  const layout = layoutFor(
    screen,
    said.players.map(p => p.id)
  )
  const ground = groundBox(layout.mine.bet)
  const at = { x: ground.x + ground.width / 2, y: ground.y + ground.height / 2 }
  const landings = () => visibleOutlines(state())
  const moves: unknown[] = []
  const hands = {
    table,
    layout: () => layout,
    say: (move: unknown) => moves.push(move)
  }
  const grip = (grip: Hand['grip']): Hand => ({
    pointer: 1,
    by: 'mouse',
    start: at,
    at,
    moved: true,
    grip
  })
  function carry(hand: Hand, things: Things) {
    const target = carriedTo({ ...state(), things }, layout, hand)
    table.store.setState({ hand, things, target })
  }

  expect(landings().stacks.get(bet)).toEqual([0, 1, 1])
  const whites = stackFromTop(state().things, me, 'white', 0).slice(0, 2)
  table.store.setState({ things: layOut(take(state().things, whites)) })
  expect(landings().stacks.get(bet)).toEqual([0, 0, 11])
  const held = take(state().things, chipsIn(state().things, 'cloth'))
  carry(
    grip({ is: 'cloth', kind: 'white', no: said.hand!.no, n: said.hand!.n }),
    held
  )
  expect(state().target?.offer.does).toBe('nothing')
  expect(landings().stacks.has(bet)).toBe(false)
  expect(landings().awaited).toEqual([])
  dropChips(hands)
  expect(
    chipsIn(state().things, 'cloth')
      .map(c => c.id)
      .sort()
  ).toEqual(whites.map(c => c.id).sort())
  expect(landings().stacks.get(bet)).toEqual([0, 0, 11])
  expect(moves).toEqual([])

  table.store.setState(s => ({
    things: takeBack(takeBack(s.things, me, 'white'), me, 'white')
  }))
  const [red] = stackFromTop(state().things, me, 'red', 0)
  table.store.setState({ things: layOut(take(state().things, [red])) })
  const [white] = stackFromTop(state().things, me, 'white', 0)
  carry(
    grip({ is: 'chips', kind: 'white', stack: 0 }),
    take(state().things, [white])
  )
  expect(state().target?.offer.does).toBe('bet')
  expect(landings().stacks.get(bet)).toEqual([0, 1, 1])
  expect(landings().awaited).toEqual([])
  returnChips(hands)
  expect(chipsIn(state().things, 'cloth').map(c => c.id)).toEqual([red.id])
  expect(landings().stacks.get(bet)).toEqual([0, 1, 1])
  expect(moves).toEqual([])
  table.stop()
})

test('card.awaited-spots: only missing or currently held cards have a landing outline', () => {
  const game = E.newTable()
  E.sit(game, me, 'Ann')
  E.sit(game, 'other', 'Ben')
  E.deal(game, () => 0, 0, me)
  const table = createTable()
  table.hear(saidTo(me, game), false)
  const state = table.store.getState
  const [first, second] = cardsIn(state().things, 'hand:me')
  const cardSpots = () =>
    visibleOutlines(state()).awaited.flatMap(o =>
      o.of === 'cards' ? o.spots : []
    )
  expect(cardSpots()).toEqual([0, 1])
  table.store.setState(s => ({
    things: moveCard(s.things, first.id, 'spots', 0)
  }))
  expect(cardSpots()).toEqual([1])
  table.store.setState(s => ({
    things: moveCard(s.things, second.id, 'spots', 1)
  }))
  expect(cardSpots()).toEqual([])
  const point = { x: 0, y: 0 }
  table.store.setState({
    hand: {
      pointer: 1,
      by: 'mouse',
      grip: { is: 'card', id: first.id },
      start: point,
      at: { x: 20, y: 40 },
      moved: true
    }
  })
  expect(cardSpots()).toEqual([0])
  table.store.setState({ hand: null })
  expect(cardSpots()).toEqual([])
  table.stop()
})

test('out.outline-of-a-stack: zero chips alone never invite a loan during a hand', () => {
  const game = E.newTable()
  for (const id of [me, 'other', 'empty']) E.sit(game, id, id)
  const [mine, , empty] = game.players
  mine.has = E.plus(mine.has, empty.has)
  mine.chips += empty.chips
  empty.has = E.NONE
  empty.chips = 0
  E.deal(game, n => n - 1, 0, me)
  const table = createTable()
  table.hear(saidTo(me, game), false)
  const state = table.store.getState()
  expect(visibleOutlines(state).stacks.has('stacks:empty')).toBe(false)
  expect(visibleOutlines(state).awaited.some(o => o.of === 'cards')).toBe(true)
})
