import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { planExchange } from '../../src/exchange.ts'
import { createTable } from '../../src/app/state/play.ts'
import { offeredAt, targetAtPlace } from '../../src/app/state/target.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { exchangeRequest, offerAt } from '../../src/app/things/offers.ts'
import { take } from '../../src/app/things/hand.ts'
import { chipsIn, count, worthOf } from '../../src/app/things/thing.ts'
import { settle } from '../../src/app/things/settle.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { roomWith } from '../exchange-fixture.ts'
import { localExchange } from '../../src/app/talk/local-exchange.ts'

for (const intervenes of ['holder', 'ranking', 'impossible'] as const) {
  test(`drag.offer-stays-the-same: ${intervenes} changes while a black is held`, () => {
    vi.useFakeTimers()
    try {
      const room = roomWith(
        [1, 8, intervenes === 'ranking' ? 19 : 0],
        [0, 5, 20],
        [0, 0, 20]
      )
      const table = createTable()
      const state = table.store.getState
      const hear = () => {
        table.hear(saidTo('0', room.t))
        vi.runAllTimers()
      }
      hear()
      const black = chipsIn(state().things, 'stacks:0', 'black')[0]
      table.move(take(state().things, [black]), 0)
      table.store.setState({ target: targetAtPlace(state(), 'stacks:1') })
      const old = offeredAt(state(), 'stacks:1')
      if (old.does !== 'exchange') throw Error('missing original offer')
      expect(old.gets).toEqual([0, 4, 10])
      E.swap(room.t, '2', 2, intervenes === 'ranking' ? '0' : '1')
      if (intervenes === 'impossible') E.swap(room.t, '2', 2, '1')
      hear()
      const current = offeredAt(state(), 'stacks:1')
      if (intervenes === 'impossible') {
        expect(current.does).toBe('nothing')
        return
      }
      if (intervenes === 'ranking') {
        expect(
          planExchange(old.give, E.stacks(room.t, '1'), E.stacks(room.t, '0'))
            ?.get
        ).toEqual([0, 5, 0])
      }
      expect(current).toEqual(old)
      const quote = exchangeRequest(old, false)
      table.releaseExchange(quote)
      expect(state().pendingExchange?.ids).toEqual(new Set([black.id]))
      expect(chipsIn(state().things, 'fingers')).toHaveLength(1)
      expect(count(chipsIn(state().things, 'stacks:1'))).toEqual(
        E.stacks(room.t, '1')
      )
      localExchange(room.t, '0', quote)
      table.hear(saidTo('0', room.t))
      expect(state().pendingExchange).not.toBeNull()
      table.confirmExchange()
      expect(state().things.find(t => t.id === black.id)?.place).toBe(
        'stacks:1'
      )
      expect(state().pendingExchange).toBeNull()
      expect([...state().trips.values()].every(t => t.delay === 0)).toBe(true)
      vi.runAllTimers()
      expect(count(chipsIn(state().things, 'stacks:0'))).toEqual(
        E.stacks(room.t, '0')
      )
    } finally {
      vi.useRealTimers()
    }
  })
}

test('exchange.not-possible-goes-back: a released stale quote keeps the actual chip until refusal', () => {
  vi.useFakeTimers()
  try {
    const room = roomWith([2, 8, 0], [0, 4, 20], [0, 0, 10])
    const table = createTable()
    const state = table.store.getState
    const view = () => saidTo('0', room.t)
    table.hear(view())
    const black = chipsIn(state().things, 'stacks:0', 'black').at(-1)!
    table.move(take(state().things, [black]), 0)
    const offer = offerAt('stacks:1', view(), state().things)
    if (offer.does !== 'exchange') throw Error('missing offer')
    table.releaseExchange(exchangeRequest(offer, false))
    E.swap(room.t, '2', 2, '1')
    table.hear(view())
    vi.runAllTimers()
    expect(state().said).toBe(true)
    expect(state().things.find(t => t.id === black.id)?.place).toBe('fingers')
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([1, 8, 0])
    expect(() =>
      localExchange(room.t, '0', exchangeRequest(offer, false))
    ).toThrow('none')
    table.hear(view())
    table.refuse(true)
    vi.runAllTimers()
    expect(state().things.find(t => t.id === black.id)).toEqual(black)
    expect(state().pendingExchange).toBeNull()
    expect(state().said).toBe(false)
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([2, 8, 0])
  } finally {
    vi.useRealTimers()
  }
})

test('exchange.bet-spot-only-as-last-resort: both views keep the paid bet values after a bet-funded exchange', () => {
  const room = roomWith([4, 8, 11], [4, 8, 11], [4, 8, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due) E.act(t, turn(), { k: 'check' })
  E.nextCard(t)
  const a = turn()
  E.act(t, a, { k: 'raise', to: 10, c: [0, 0, 10] })
  const b = turn()
  E.act(t, b, { k: 'call', c: [0, 0, 10] })
  const me = turn()
  const tables = h.seats.map(s => {
    const table = createTable()
    table.hear(saidTo(s.id, t))
    return { id: s.id, things: table.store.getState().things }
  })
  const quote = E.changer(t, me, 1)!
  expect(quote.fromBets).toBe(true)
  // Supply the actual core change as the main button's offer to check its source flag and safety veto.
  const view = saidTo(me, t)
  const button = (change: E.Change) =>
    buttons({
      table: { ...view, pay: { n: 10, c: null, back: E.NONE, change } },
      quiet: false,
      things: tables.find(s => s.id === me)!.things
    }).find(b => b.side === 'middle')
  expect(button(quote)?.says).toEqual({
    t: 'exchange',
    from: me,
    seq: 0,
    with: 'pot',
    c: quote.give,
    back: quote.get,
    no: h.no,
    fromBets: true
  })
  expect(button({ ...quote, canQuote: false })).toBeUndefined()
  E.exchange(t, me, {
    with: 'pot',
    c: quote.give,
    back: quote.get,
    no: h.no,
    fromBets: true
  })
  for (const before of tables) {
    const after = settle(before.things, saidTo(before.id, t), 'exchange')
    expect(after.faults).toEqual([])
    expect(worthOf(chipsIn(after.things, `bet:${a}`))).toBe(10)
    expect(worthOf(chipsIn(after.things, `bet:${b}`))).toBe(10)
    expect(worthOf(chipsIn(after.things, 'heap'))).toBe(3)
    expect(count(chipsIn(after.things, `stacks:${me}`))).toEqual(
      E.stacks(t, me)
    )
  }
})

for (const mode of [
  'delayed answer',
  'discarded playback',
  'hidden acceptance'
] as const) {
  test(`exchange.both-halves-move: the accepted request survives ${mode}`, () => {
    vi.useFakeTimers()
    try {
      const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
      const table = createTable()
      const state = table.store.getState
      const view = () => saidTo('0', room.t)
      table.hear(view())
      const red = chipsIn(state().things, 'stacks:0', 'red').at(-1)!
      table.move(take(state().things, [red]), 0)
      const offer = offerAt('stacks:1', view(), state().things)
      if (offer.does !== 'exchange') throw Error('missing offer')
      const quote = exchangeRequest(offer, false)
      expect(table.sendExchange(quote)).toBe(true)
      if (mode === 'discarded playback') {
        E.swap(room.t, '2', 2, '1')
        table.hear(view())
      }
      const visited: string[] = []
      const stop = table.store.subscribe(s => {
        const place = s.things.find(t => t.id === red.id)!.place
        if (visited.at(-1) !== place) visited.push(place)
      })
      localExchange(room.t, '0', quote)
      table.hear(view(), mode !== 'hidden acceptance')
      if (mode === 'discarded playback') {
        table.confirmExchange()
        E.swap(room.t, '2', 2, '1')
        table.hear(view(), false)
      } else {
        vi.runAllTimers()
        expect(state().said).toBe(true)
        expect(state().pendingExchange?.sent).toBe(true)
        expect(state().things.find(t => t.id === red.id)?.place).toBe('fingers')
        expect(table.sendExchange(quote)).toBe(false)
        table.confirmExchange()
      }
      vi.runAllTimers()
      expect(state().said).toBe(false)
      expect(state().pendingExchange).toBeNull()
      stop()
      expect(visited).toContain('stacks:1')
      expect(state().things.find(t => t.id === red.id)?.place).toBe(
        mode === 'discarded playback' ? 'stacks:2' : 'stacks:1'
      )
      expect(count(chipsIn(state().things, 'stacks:0'))).toEqual(
        E.stacks(room.t, '0')
      )
      expect(count(chipsIn(state().things, 'stacks:1'))).toEqual(
        E.stacks(room.t, '1')
      )
    } finally {
      vi.useRealTimers()
    }
  })
}
