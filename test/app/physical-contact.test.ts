import { expect, it } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { heard } from '../../src/app/sound/heard.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { lowerPeek, peekCards, togglePeek } from '../../src/app/state/peek.ts'
import { createTable } from '../../src/app/state/play.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { createTouch } from '../../src/app/touch/touch.ts'
import { saidTo } from './evening.ts'

function activeHand() {
  const game = E.newTable()
  for (const id of ['me', 'other']) E.sit(game, id, id)
  E.deal(game, () => 0)
  for (const seat of game.hand!.seats)
    E.pick(game, seat.id, seat.down.slice(0, 2))
  E.nextCard(game)
  return game
}

function atTable() {
  const game = activeHand()
  const table = createTable()
  table.hear(saidTo('me', game))
  const before = table.store.getState()
  const layout = layoutFor(
    { width: 402, height: 681 },
    seatedAround(before.table)
  )
  const cards = peekCards(before)
  const sounds: string[] = []
  const stop = table.store.subscribe((now, was) => {
    const contacts = heard(was, now, layout, () => 0.5).filter(s => s.contact)
    for (const sound of contacts) {
      expect(new Set(sound.things)).toEqual(new Set(cards.map(c => c.id)))
      expect(sound.knocks).toHaveLength(1)
      expect(sound.knocks[0].recording).toBe('card')
      sounds.push(now.contact!.kind)
    }
  })
  return { table, before, cards, layout, sounds, game, stop }
}

it('sound.card-bends: deliberate toggles sound once, automatic lowering and reconstruction stay silent', () => {
  const { table, before, cards, sounds, game, stop } = atTable()
  expect(cards).toHaveLength(2)
  expect(togglePeek(table)).toBe(true)
  expect(table.store.getState().things).toBe(before.things)
  expect(table.store.getState().trips).toBe(before.trips)
  expect(togglePeek(table)).toBe(true)
  expect(togglePeek(table)).toBe(true)
  lowerPeek(table.store)
  table.hear(saidTo('me', game), false)
  expect(sounds).toEqual(['card bend', 'card settle', 'card bend'])
  stop()
  table.stop()
})

it('sound.card-bends: one real bend and return even across multiple pointer frames or cancellation', () => {
  const { table, before, cards, layout, sounds, stop } = atTable()
  const touch = createTouch({
    table,
    layout: () => layout,
    say: () => undefined
  })
  const spot = cards
    .map(c => spotOf(layout, c, aroundOf(before, c)))
    .sort((a, b) => b.z - a.z)[0]
  const pointer = {
    id: 1,
    by: 'finger' as const,
    x: spot.x + spot.width / 2,
    y: spot.y + spot.height / 2
  }
  expect(touch.down(pointer)).toBe(true)
  touch.move({ ...pointer, y: pointer.y - 30 })
  touch.move({ ...pointer, y: pointer.y - 40 })
  touch.move({ ...pointer, y: pointer.y - 20 })
  expect(sounds).toEqual(['card bend'])
  touch.cancel(pointer.id)
  touch.up(pointer)
  expect(table.store.getState().peek).toBe(0)
  expect(sounds).toEqual(['card bend', 'card settle'])
  expect(touch.down(pointer)).toBe(true)
  touch.move({ ...pointer, y: pointer.y + 30 })
  touch.up(pointer)
  expect(sounds).toEqual(['card bend', 'card settle'])
  stop()
  table.stop()
})
