import { expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { heard } from '../../src/app/sound/heard.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { lowerPeek, peekCards, togglePeek } from '../../src/app/state/peek.ts'
import { createTable } from '../../src/app/state/play.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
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

it('sound.card-bends: in-place contacts have card identities and are never replayed', () => {
  const game = activeHand()
  const table = createTable()
  table.hear(saidTo('me', game))
  const before = table.store.getState()
  const ids = peekCards(before).map(card => card.id)
  expect(ids).toHaveLength(2)
  const layout = layoutFor(
    { width: 402, height: 681 },
    seatedAround(before.table)
  )
  const sound = (a: typeof before, b: typeof before) =>
    heard(a, b, layout, () => 0.5)
  expect(togglePeek(table)).toBe(true)
  const bent = table.store.getState()
  expect(bent.things).toBe(before.things)
  expect(bent.trips).toBe(before.trips)
  const contacts = sound(before, bent)
  expect(contacts).toHaveLength(1)
  expect(contacts[0].contact).toBe(true)
  expect(new Set(contacts[0].things)).toEqual(new Set(ids))
  expect(sound(bent, { ...bent })).toEqual([])
  expect(togglePeek(table)).toBe(true)
  const flat = table.store.getState()
  expect(sound(bent, flat)).toHaveLength(1)
  expect(togglePeek(table)).toBe(true)
  const looking = table.store.getState()
  lowerPeek(table.store)
  expect(sound(looking, table.store.getState())).toEqual([])
  table.hear(saidTo('other', game))
  expect(sound(looking, table.store.getState())).toEqual([])
  table.stop()
})

it('sound.card-bends: a public turn in place has contact, while coming back is silent', () => {
  vi.useFakeTimers()
  try {
    const game = activeHand()
    const h = game.hand!
    while (h.street < 3) {
      while (!h.due) E.act(game, h.seats[h.turn].id, { k: 'check' })
      E.nextCard(game)
    }
    E.act(game, h.seats[h.turn].id, { k: 'check' })
    const table = createTable()
    table.hear(saidTo('me', game))
    const before = table.store.getState()
    const layout = layoutFor(
      { width: 402, height: 681 },
      seatedAround(before.table)
    )
    const contacts = vi.fn<(sound: Sound) => void>()
    table.store.subscribe((now, was) => {
      for (const sound of heard(was, now, layout, () => 0.5))
        if (sound.contact) contacts(sound)
    })
    E.act(game, h.seats[h.turn].id, { k: 'check' })
    expect(h.over).toBeTruthy()
    table.hear(saidTo('me', game))
    vi.runAllTimers()
    expect(contacts).toHaveBeenCalledTimes(2)
    const ids = contacts.mock.calls.flatMap(([sound]) => sound.things)
    expect(new Set(ids).size).toBe(6)
    expect(
      ids.every(id =>
        before.things.find(t => t.id === id)?.place.startsWith('hidden:')
      )
    ).toBe(true)
    table.hear(saidTo('me', game), false)
    vi.runAllTimers()
    expect(contacts).toHaveBeenCalledTimes(2)
    table.stop()
  } finally {
    vi.useRealTimers()
  }
})
