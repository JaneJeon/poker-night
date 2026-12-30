// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, test, vi } from 'vitest'
import { Room } from '../../src/room.ts'
import { CASE, worth } from '../../src/engine.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { choices } from '../../src/app/signs/choices.ts'
import { createTable } from '../../src/app/state/play.ts'
import { PlayingTable } from '../../src/app/table/PlayingTable.tsx'
import type { Hears, Talk } from '../../src/app/talk/talk.ts'
import type { Said } from '../../src/app/things/said.ts'

const TOKEN = 'ann'

/** An actual room, with a direct line instead of a websocket. */
function roomTable() {
  const room = new Room()
  let hears: Hears | undefined
  function seen(token = TOKEN): Said {
    const view = room.view(token)
    if (!('deal' in view)) throw new Error('Room is sealed')
    return structuredClone(view)
  }
  function tell() {
    hears?.said(seen())
  }
  function sit(token: string, name: string) {
    room.heard[`${token} connection`] = room.now
    room.take(token, { t: 'sit', name })
    tell()
    return room.playerOf[token]
  }
  const me = sit(TOKEN, 'Ann')
  function deal() {
    room.take(TOKEN, { t: 'deal', v: room.t.v })
    tell()
  }
  const join = (listener: Hears): Talk => {
    hears = listener
    tell()
    return {
      say(say) {
        if (say.t !== 'deal') throw new Error('Only dealing is used here')
        deal()
      },
      leave() {
        hears = undefined
      }
    }
  }
  return { me, sit, seen, join, deal }
}

const things = (element: Element) => [
  ...element.querySelectorAll<HTMLElement>('.thing')
]
const at = (thing: HTMLElement) => thing.dataset.at

const phone = { width: 402, height: 681 }
const laptop = { width: 1470, height: 800 }

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

for (const screen of [phone, laptop]) {
  test(`place.sit-brings-300: ${screen.width}px, the chips arrive before Deal appears`, async () => {
    vi.useFakeTimers()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('innerWidth', screen.width)
    vi.stubGlobal('innerHeight', screen.height)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    const room = roomTable()
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    try {
      act(() =>
        root.render(<PlayingTable join={room.join}>{() => null}</PlayingTable>)
      )
      const before = new Map(
        things(host).map(thing => [thing.dataset.id, thing])
      )
      const own = things(host).filter(thing => at(thing) === 'stacks')
      expect(own).toHaveLength(CASE.reduce((a, b) => a + b))
      act(() => {
        room.sit('ben', 'Ben')
      })
      expect(things(host).filter(thing => at(thing) === 'stacks')).toHaveLength(
        2 * own.length
      )
      expect(things(host)).toHaveLength(before.size)
      expect(new Set(things(host).map(thing => thing.dataset.id)).size).toBe(
        before.size
      )
      for (const thing of things(host))
        expect(thing).toBe(before.get(thing.dataset.id))
      // During the arrival the count waits for the chips to land, and the dealer cannot deal yet.
      expect(
        [...host.querySelectorAll('.label')].filter(
          e => e.textContent === String(worth(CASE))
        )
      ).toHaveLength(1)
      expect(
        [...host.querySelectorAll('button')].some(b => b.textContent === 'Deal')
      ).toBe(false)
      await act(async () => vi.advanceTimersByTimeAsync(419))
      expect(
        [...host.querySelectorAll('button')].some(b => b.textContent === 'Deal')
      ).toBe(false)
      await act(async () => vi.advanceTimersByTimeAsync(1))
      expect(
        [...host.querySelectorAll('.label')].filter(
          e => e.textContent === String(worth(CASE))
        )
      ).toHaveLength(2)
      expect(
        [...host.querySelectorAll('button')].some(b => b.textContent === 'Deal')
      ).toBe(true)

      // Hesitating after the chips land must leave the deal available.
      await act(async () => vi.advanceTimersByTimeAsync(1000))
      const deal = [...host.querySelectorAll('button')].find(
        b => b.textContent === 'Deal'
      )!
      expect(deal.disabled).toBe(false)
      act(() => deal.click())
      await act(async () => vi.runAllTimersAsync())
      expect(things(host).filter(thing => at(thing) === 'hand')).toHaveLength(8)
      expect(things(host)).toHaveLength(before.size)
      expect(new Set(things(host).map(thing => thing.dataset.id)).size).toBe(
        before.size
      )
      for (const thing of things(host))
        expect(thing).toBe(before.get(thing.dataset.id))
    } finally {
      act(() => root.unmount())
      host.remove()
    }
  })
}

test('two arrivals missed while away are shown as they now lie', () => {
  const room = roomTable()
  const before = room.seen()
  room.sit('ben', 'Ben')
  room.sit('cat', 'Cat')
  expect(steps(before, room.seen()).map(s => s.act)).toEqual(['look'])
})

test('place.sit-brings-300: Deal waits through two observed arrivals', async () => {
  vi.useFakeTimers()
  const room = roomTable()
  const table = createTable()
  const stop = table.store.subscribe(s => {
    if (choices(s).some(c => c.hears.t === 'deal')) {
      expect(s.table?.players).toHaveLength(3)
      expect(s.trips.size).toBe(0)
    }
  })
  try {
    table.hear(room.seen())
    room.sit('ben', 'Ben')
    table.hear(room.seen())
    await vi.advanceTimersByTimeAsync(200)
    room.sit('cat', 'Cat')
    table.hear(room.seen())
    await vi.advanceTimersByTimeAsync(219)
    expect(table.store.getState().trips.size).toBe(CASE.reduce((a, b) => a + b))
    await vi.advanceTimersByTimeAsync(1)
    expect(choices(table.store.getState())).toEqual([])
    await vi.runAllTimersAsync()
    expect(choices(table.store.getState()).map(c => c.hears.t)).toEqual([
      'deal'
    ])
  } finally {
    stop()
    table.stop()
  }
})
