import { expect, test, vi } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, spotOf } from '../../src/app/layout/spot.ts'
import { createTable } from '../../src/app/state/play.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { offeredAt } from '../../src/app/state/target.ts'
import { stackFromTop } from '../../src/app/things/hand.ts'
import { createTouch } from '../../src/app/touch/touch.ts'
import { dropButton } from '../../src/app/signs/buttons.ts'
import { comingBack } from '../../src/app/signs/landings.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { chipsIn } from '../../src/app/things/thing.ts'
import type { Say } from '../../src/app/talk/talk.ts'
import { act } from '../../src/engine.ts'
import { localExchange } from '../../src/app/talk/local-exchange.ts'
import { exchangeBeforeTurn, ME } from './betting.ts'

for (const moved of [false, true]) {
  test(`drag.offer-stays-the-same: an offered exchange survives the turn changing (${moved ? 'small move' : 'still'})`, () => {
    vi.useFakeTimers()
    try {
      const scenario = exchangeBeforeTurn()
      const table = createTable()
      const state = () => table.store.getState()
      table.hear(scenario.view())
      const layout = layoutFor(
        { width: 402, height: 681 },
        seatedAround(state().table)
      )
      const asked: Say[] = []
      const touch = createTouch({
        table,
        layout: () => layout,
        say: s => asked.push(s)
      })
      const red = stackFromTop(state().things, ME, 'red', 0)[0]
      const start = spotOf(layout, red, aroundOf(state(), red))
      const held = chipSpot(
        layout,
        { place: 'heap', kind: 'white', spot: 0 },
        aroundOf(state(), null)
      )
      const pointer = (x: number, y: number) => ({
        id: 1,
        by: 'finger' as const,
        x,
        y
      })
      touch.down(pointer(start.x + start.width / 2, start.y + start.height / 2))
      touch.move(pointer(start.x + start.width * 1.4, start.y - 40))
      const over = pointer(
        held.x + held.width / 2,
        held.y + held.height / 2 + 54
      )
      touch.move(over)
      expect(state().target?.offer.does).toBe('exchange')
      expect(comingBack(state(), 'heap')).toHaveLength(10)
      scenario.advance()
      table.hear(scenario.view())
      vi.runAllTimers()
      expect(state().table!.options).not.toBeNull()
      if (moved) touch.move({ ...over, x: over.x + 1 })
      expect(offeredAt(state(), 'heap').does).toBe('exchange')
      expect(dropButton(state())).toMatchObject({
        is: 'exchange',
        exchange: { get: [0, 0, 10] },
        says: {
          t: 'exchange',
          from: ME,
          seq: 0,
          c: [0, 1, 0],
          back: [0, 0, 10],
          with: 'pot',
          no: scenario.table.hand!.no
        }
      })
      expect(comingBack(state(), 'heap')).toHaveLength(10)
      touch.up(over)
      expect(asked).toEqual([
        {
          t: 'exchange',
          from: ME,
          seq: 0,
          c: [0, 1, 0],
          back: [0, 0, 10],
          with: 'pot',
          no: scenario.table.hand!.no
        }
      ])
      expect(chipsIn(state().things, 'fingers')).toHaveLength(1)
      const quote = asked[0]
      if (quote.t !== 'exchange') throw Error('missing exchange')
      localExchange(scenario.table, ME, quote)
      table.hear(scenario.view())
      table.confirmExchange()
      vi.runAllTimers()
      expect(scenario.view().hand!.seats.find(s => s.id === ME)!.bet).toBe(0)
      expect(chipsIn(state().things, 'fingers')).toHaveLength(0)
      expect(chipsIn(state().things, `bet:${ME}`)).toHaveLength(0)
    } finally {
      vi.useRealTimers()
    }
  })
}

test('drag.offer-stays-the-same: withdrawing a bet does not make its drop an exchange', () => {
  vi.useFakeTimers()
  try {
    const scenario = exchangeBeforeTurn()
    scenario.advance()
    const table = createTable()
    const state = () => table.store.getState()
    table.hear(scenario.view())
    const layout = layoutFor(
      { width: 1470, height: 800 },
      seatedAround(state().table)
    )
    const asked: Say[] = []
    const touch = createTouch({
      table,
      layout: () => layout,
      say: s => asked.push(s)
    })
    const red = stackFromTop(state().things, ME, 'red', 0)[0]
    const start = spotOf(layout, red, aroundOf(state(), red))
    const heap = chipSpot(
      layout,
      { place: 'heap', kind: 'white', spot: 0 },
      aroundOf(state(), null)
    )
    const pointer = (x: number, y: number) => ({
      id: 1,
      by: 'mouse' as const,
      x,
      y
    })
    const at = pointer(start.x + start.width / 2, start.y + start.height / 2)
    const over = pointer(heap.x + heap.width / 2, heap.y + heap.height / 2)
    touch.move(at)
    touch.down(at)
    touch.move(over)
    expect(state().target?.offer.does).toBe('bet')
    act(scenario.table, ME, { k: 'call' })
    table.hear(scenario.view())
    vi.runAllTimers()
    expect(offeredAt(state(), 'heap').does).toBe('nothing')
    touch.up(over)
    expect(asked).toEqual([])
    expect(chipsIn(state().things, 'fingers')).toHaveLength(0)
  } finally {
    vi.useRealTimers()
  }
})
