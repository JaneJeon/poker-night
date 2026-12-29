import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { capturedRoundOne } from '../heap-exchange-fixture.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { createTable } from '../../src/app/state/play.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { layOut, take } from '../../src/app/things/hand.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'

const ME = '2'
const main = (table: ReturnType<typeof createTable>) =>
  buttons(table.store.getState()).find(b => b.side === 'middle')

for (const afterBlack of [false, true]) {
  test(`owe.short-of-a-colour: hand 3970 ${afterBlack ? 'after' : 'before'} the legacy black change offers separate safe exchanges`, () => {
    vi.useFakeTimers()
    try {
      const room = capturedRoundOne(afterBlack)
      const t = room.t
      const h = t.hand!
      const table = createTable()
      const state = table.store.getState
      const hear = () => {
        table.hear(saidTo(ME, t))
        vi.runAllTimers()
      }
      hear()
      expect(E.owes(t, ME)?.change).toBeNull()
      expect(E.needs(t, ME, 41, false)?.canQuote).toBe(false)
      expect(E.exact(E.player(t, ME).has, 41, false)).toBeNull()
      const expected = afterBlack
        ? [
            [1, 0, 0],
            [0, 1, 0]
          ]
        : [
            [0, 1, 0],
            [0, 1, 0],
            [1, 0, 0]
          ]
      const total = E.total(t)
      for (const [seq, c] of expected.entries()) {
        expect(
          outlines(state().table!, state().things).some(
            o => o.place === 'cloth'
          )
        ).toBe(false)
        const action = main(table)
        expect(action?.is).toBe('exchange')
        const quote = action!.says
        if (quote.t !== 'exchange') throw Error('expected one exchange')
        expect(quote).toMatchObject({
          from: ME,
          seq,
          with: 'pot',
          c,
          fromBets: true,
          no: h.no
        })
        expect(table.sendExchange(quote)).toBe(true)
        expect(room.take(ME, { ...quote, i: `quote-${seq}` })).toBe(true)
        hear()
        table.confirmExchange(quote)
        vi.runAllTimers()
        expect(E.splitBets(h).complete).toBe(true)
        expect(count(chipsIn(state().things, `stacks:${ME}`))).toEqual(
          E.player(t, ME).has
        )
        expect(E.total(t)).toEqual(total)
      }
      expect(main(table)).toMatchObject({ is: 'call', n: 41 })
      expect(E.exact(E.player(t, ME).has, 45, false)).toEqual([0, 4, 5])
      room.take(ME, {
        t: 'act',
        move: { k: 'raise', to: 187, c: [0, 4, 5] },
        no: h.no,
        n: h.n,
        i: 'raise'
      })
      expect(h.did).toMatchObject({ bet: 187, c: [0, 4, 5], back: [0, 0, 0] })
      expect(E.total(t)).toEqual(total)
      // The exact wager is accepted; preserving every paid spot after it is the separate core gap in docs/GAPS.md.
      // The prior call-with-change exception remains a separate rule decision, not a refused quote fallback.
      if (!afterBlack) {
        const next = h.seats[h.turn].id
        expect(E.owes(t, next)).toMatchObject({
          n: 5,
          c: [1, 0, 0],
          back: [0, 4, 5],
          change: null
        })
        const player = createTable()
        player.hear(saidTo(next, t))
        expect(main(player)).toMatchObject({ is: 'call', n: 5 })
        player.stop()
      }
      table.stop()
    } finally {
      vi.useRealTimers()
    }
  })
}

test('owe.short-of-a-colour: a canQuote:false preferred change selects the safe alternative, capability required', () => {
  const room = capturedRoundOne(true)
  const t = room.t
  const view = saidTo(ME, t)
  const preferred = E.needs(t, ME, 41, false)!
  expect(preferred.canQuote).toBe(false)
  // The actual preferred red change supplied by the core is unsafe, even though this saved game's call-with-change would fit.
  view.pay = { n: 41, c: null, back: E.NONE, change: preferred }
  const table = createTable()
  table.hear(view)
  expect(main(table)?.says).toMatchObject({
    t: 'exchange',
    c: [1, 0, 0],
    back: [0, 5, 0],
    fromBets: true
  })
  table.stop()
  const older = createTable()
  delete view.exchangeSeq
  older.hear(view)
  expect(main(older)).toBeUndefined()
  older.stop()
})

test('button.says-the-cloth: change takes only stacked chips while the staged red remains yours', () => {
  vi.useFakeTimers()
  try {
    const room = capturedRoundOne(true)
    const t = room.t
    const table = createTable()
    const state = table.store.getState
    const hear = () => {
      table.hear(saidTo(ME, t))
      vi.runAllTimers()
    }
    hear()
    const red = chipsIn(state().things, `stacks:${ME}`, 'red').at(-1)!
    table.move(layOut(take(state().things, [red])), 0)
    for (const [seq, c] of [
      [1, 0, 0],
      [0, 1, 0]
    ].entries()) {
      const quote = main(table)?.says
      expect(quote).toMatchObject({ t: 'exchange', c, seq, fromBets: true })
      if (quote?.t !== 'exchange') throw Error('expected safe exchange')
      expect(table.sendExchange(quote)).toBe(true)
      expect(room.take(ME, { ...quote, i: `staged-${seq}` })).toBe(true)
      hear()
      table.confirmExchange(quote)
      vi.runAllTimers()
      expect(chipsIn(state().things, 'cloth').map(c => c.id)).toEqual([red.id])
      expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 1, 0])
    }
    expect(main(table)?.says).toMatchObject({
      t: 'act',
      move: { k: 'call', c: [0, 4, 1] }
    })
    table.stop()
  } finally {
    vi.useRealTimers()
  }
})
