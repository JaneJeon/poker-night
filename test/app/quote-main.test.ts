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
      expect(E.owes(t, ME)?.c?.[0] ?? 0).toBe(0)
      expect(E.exact(E.player(t, ME).has, 41, false)).toBeNull()
      const expected = afterBlack
        ? [[0, 1, 0]]
        : [
            [1, 0, 0],
            [0, 1, 0]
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
      // The next caller cannot wager a black. They can exchange it for five
      // reds, then one red for whites, without waiting for the raiser.
      const next = h.seats[h.turn].id
      const player = createTable()
      const nextState = player.store.getState
      const hearing = () => {
        player.hear(saidTo(next, t))
        vi.runAllTimers()
      }
      hearing()
      for (const [seq, c] of [
        [1, 0, 0],
        [0, 1, 0]
      ].entries()) {
        expect(
          outlines(nextState().table!, nextState().things).some(
            o => o.place === 'cloth'
          )
        ).toBe(false)
        const quote = main(player)?.says
        expect(quote).toMatchObject({ t: 'exchange', c, seq, fromBets: true })
        if (quote?.t !== 'exchange') throw Error('expected change')
        expect(player.sendExchange(quote)).toBe(true)
        expect(room.take(next, { ...quote, i: `next-${seq}` })).toBe(true)
        hearing()
        player.confirmExchange(quote)
        vi.runAllTimers()
      }
      const call = main(player)?.says
      expect(call).toMatchObject({ t: 'act', move: { k: 'call' } })
      if (call?.t !== 'act') throw Error('expected call')
      expect(room.take(next, { ...call, i: 'call-five' })).toBe(true)
      expect(h.did?.c).toEqual([0, 0, 5])
      const last = h.seats[h.turn].id
      const third = createTable()
      third.hear(saidTo(last, t))
      const reply = main(third)?.says
      expect(reply).toMatchObject({ t: 'act', move: { k: 'call' } })
      if (reply?.t !== 'act') throw Error('expected call')
      expect(room.take(last, { ...reply, i: 'call-four' })).toBe(true)
      expect(h.did?.c).toEqual([0, 0, 4])
      expect(h.due).toBe(true)
      expect(E.total(t)).toEqual(total)
      player.stop()
      third.stop()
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
  // An older server could mark the preferred paid-spot quote as unavailable.
  const preferred = { ...E.needs(t, ME, 41, false)!, canQuote: false as const }
  view.changes[1] = preferred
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

  // An older writer could offer a black overpayment. It is not a legal round-one Call.
  view.pay = { n: 41, c: [1, 0, 0], back: [0, 0, 9], change: null }
  view.changes = []
  const oldCall = createTable()
  oldCall.hear(view)
  expect(main(oldCall)).toBeUndefined()
  expect(
    outlines(view, oldCall.store.getState().things).some(
      o => o.place === 'cloth'
    )
  ).toBe(false)
  oldCall.stop()

  // A legal red overpayment with known change remains usable without quote capability.
  const red = saidTo(ME, t)
  delete red.exchangeSeq
  const withChange = createTable()
  withChange.hear(red)
  const action = main(withChange)?.says
  expect(action).toMatchObject({
    t: 'act',
    move: { k: 'call', c: [0, 5, 0] }
  })
  if (action?.t !== 'act') throw Error('expected red overpayment')
  expect(room.take(ME, { ...action, i: 'old-red' })).toBe(true)
  expect(t.hand!.did).toMatchObject({
    c: [0, 5, 0],
    back: [0, 0, 9]
  })
  withChange.stop()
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
    for (const [seq, c] of [[0, 1, 0]].entries()) {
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
