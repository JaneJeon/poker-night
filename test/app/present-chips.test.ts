import { expect, it, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { presentChips, trips } from '../../src/app/pace/trips.ts'
import { contactsFor } from '../../src/app/state/contacts.ts'
import { EMPTY, type TableState } from '../../src/app/state/state.ts'
import type { Chip } from '../../src/app/things/thing.ts'

const chip = (id: string, spot: number): Chip => ({
  id,
  is: 'chip',
  kind: 'white',
  place: 'stacks:me',
  spot,
  from: null
})

it('number.counts-its-place: a chip changing spots still counts, while incoming chips wait to land', () => {
  const things = [chip('white0', 0), chip('white1', 1), chip('white2', 2)]
  const going = trips(
    {
      things,
      moved: [
        { id: 'white0', from: 'stacks:me', to: 'stacks:me' },
        { id: 'white1', from: 'won:me', to: 'stacks:me' }
      ]
    },
    'tidy'
  )
  expect(presentChips(things, 'stacks:me', going).map(c => c.id)).toEqual([
    'white0',
    'white2'
  ])
  expect(presentChips(things, 'stacks:me', new Map()).map(c => c.id)).toEqual([
    'white0',
    'white1',
    'white2'
  ])
  for (const place of ['bet:me', 'heap', 'won:me'] as const) {
    const arriving = { ...things[0], place }
    const moving = trips(
      {
        things: [arriving],
        moved: [{ id: arriving.id, from: 'stacks:me', to: place }]
      },
      'bet'
    )
    expect(presentChips([arriving], place, moving)).toEqual([])
    expect(presentChips([arriving], place, new Map())).toEqual([arriving])
  }
})

it('number.counts-its-place: changing the destination spot does not make an arriving chip count early', () => {
  vi.useFakeTimers()
  try {
    const before = { ...chip('white0', 0), place: 'heap' as const }
    const arrived = chip('white0', 0)
    const shifted = chip('white0', 1)
    const store = createStore<TableState>(() => ({
      ...EMPTY,
      things: [before]
    }))
    const contact = contactsFor(store, (ms, fn) => {
      setTimeout(fn, ms)
    })
    const first = contact.forHand([arrived], 400, {}, [], false)
    contact.send([arrived], first, {})
    expect(
      presentChips(store.getState().things, 'stacks:me', store.getState().trips)
    ).toEqual([])
    const second = contact.forHand([shifted], 600, {}, [], false)
    contact.send([shifted], second, {})
    vi.advanceTimersByTime(400)
    expect(
      presentChips(store.getState().things, 'stacks:me', store.getState().trips)
    ).toEqual([])
    vi.advanceTimersByTime(200)
    expect(
      presentChips(store.getState().things, 'stacks:me', store.getState().trips)
    ).toEqual([shifted])
    const movedAgain = chip('white0', 2)
    const within = contact.forHand([movedAgain], 300, {}, [], false)
    contact.send([movedAgain], within, {})
    expect(
      presentChips(store.getState().things, 'stacks:me', store.getState().trips)
    ).toEqual([movedAgain])
  } finally {
    vi.useRealTimers()
  }
})
