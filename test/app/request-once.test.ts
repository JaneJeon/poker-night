import { expect, test, vi } from 'vitest'
import { createTable } from '../../src/app/state/play.ts'
import { offeredAt, targetAtPlace } from '../../src/app/state/target.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { exchangeRequest } from '../../src/app/things/offers.ts'
import { take } from '../../src/app/things/hand.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'
import { localExchange } from '../../src/app/talk/local-exchange.ts'
import { roomWith } from '../exchange-fixture.ts'
import { returnRequest } from '../return-proof.ts'

const fresh = () => roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])

function redOffer(table: ReturnType<typeof createTable>, me = '0') {
  const state = table.store.getState
  const red = chipsIn(state().things, `stacks:${me}`, 'red').at(-1)!
  table.move(take(state().things, [red]), 0)
  table.store.setState({ target: targetAtPlace(state(), 'stacks:1') })
  const offer = offeredAt(state(), 'stacks:1')
  if (offer.does !== 'exchange') throw Error('missing offer')
  return { red, offer, quote: exchangeRequest(offer, false) }
}

test('drag.offer-stays-the-same: a same-seat trade withdraws the held offer without renewing its sequence', () => {
  vi.useFakeTimers()
  try {
    const room = fresh()
    const table = createTable()
    const state = table.store.getState
    const view = () => saidTo('0', room.t)
    table.hear(view())
    const { quote, offer } = redOffer(table)
    expect(quote).toMatchObject({ from: '0', seq: 0 })
    // A different person's exchange can leave this exact offer legal.
    localExchange(room.t, '2', {
      t: 'exchange',
      from: '2',
      seq: 0,
      with: '1',
      c: [0, 0, 10],
      back: [0, 1, 0],
      no: null
    })
    table.hear(view())
    vi.runAllTimers()
    expect(offeredAt(state(), 'stacks:1')).toEqual(offer)
    // Another tab of the same seat makes a trade. Its sequence changed, even though our mix still fits.
    localExchange(room.t, '0', { ...quote, c: [0, 0, 10], back: [0, 1, 0] })
    table.hear(view())
    vi.runAllTimers()
    expect(state().target?.offer).toEqual(offer)
    expect(offeredAt(state(), 'stacks:1')).toEqual({
      does: 'nothing',
      why: { why: 'table changed' }
    })
    table.store.setState({ target: null })
    const next = targetAtPlace(state(), 'stacks:1')!.offer
    expect(next).toMatchObject({
      does: 'exchange',
      from: '0',
      seq: 1,
      give: quote.c,
      gets: quote.back
    })
  } finally {
    vi.useRealTimers()
  }
})

test('lost.said-once: a late reply after acceptance and reversal reconciles to the current view', () => {
  vi.useFakeTimers()
  try {
    const room = fresh()
    const table = createTable()
    const state = table.store.getState
    const view = () => saidTo('0', room.t)
    table.hear(view())
    const { quote } = redOffer(table)
    expect(table.sendExchange(quote)).toBe(true)
    localExchange(room.t, '0', quote)
    table.hear(view())
    expect(state().pendingExchange?.quote).toBe(quote)
    expect(chipsIn(state().things, 'fingers')).toHaveLength(1)
    localExchange(room.t, '0', {
      ...quote,
      seq: 1,
      c: quote.back,
      back: quote.c
    })
    table.hear(view())
    table.refuse(true, 'late', quote)
    vi.runAllTimers()
    expect(state().pendingExchange).toBeNull()
    expect(state().said).toBe(false)
    expect(state().why).toEqual({ why: 'table changed' })
    expect(state().trips.size).toBe(0)
    expect(chipsIn(state().things, 'fingers')).toHaveLength(0)
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([4, 8, 20])
    expect(state().table?.exchangeSeq).toBe(2)
    const newer = redOffer(table).quote
    expect(newer).toEqual({ ...quote, seq: 2 })
    expect(table.sendExchange(newer)).toBe(true)
    // An earlier seat/request answer must never release the new decision.
    table.refuse(true, 'late', quote)
    expect(state().pendingExchange?.quote).toBe(newer)
    localExchange(room.t, '0', newer)
    table.hear(view())
    table.confirmExchange(newer)
    vi.runAllTimers()
    expect(state().pendingExchange).toBeNull()
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([4, 7, 30])
  } finally {
    vi.useRealTimers()
  }
})

test('place.one-person-one-place: an old occupant answer cannot disturb a replacement’s pending quote', () => {
  vi.useFakeTimers()
  try {
    const room = fresh()
    const table = createTable()
    const state = table.store.getState
    table.hear(saidTo('0', room.t))
    const { quote } = redOffer(table)
    expect(table.sendExchange(quote)).toBe(true)
    room.take('0', { ...returnRequest(room, '0', 'notme', '0'), i: 'leave' })
    room.take('0', { t: 'sit', name: 'New person', i: 'sit' })
    const replacement = room.playerOf['0']
    table.hear(saidTo(replacement, room.t))
    expect(state().pendingExchange).toBeNull()
    expect(chipsIn(state().things, 'fingers')).toHaveLength(0)
    const freshQuote = redOffer(table, replacement).quote
    expect(freshQuote.from).toBe(replacement)
    expect(freshQuote.seq).toBe(0)
    expect(table.sendExchange(freshQuote)).toBe(true)
    table.refuse(true, 'late', quote)
    expect(state().pendingExchange?.quote).toBe(freshQuote)
    localExchange(room.t, replacement, freshQuote)
    table.hear(saidTo(replacement, room.t))
    table.confirmExchange(freshQuote)
    vi.runAllTimers()
    expect(count(chipsIn(state().things, `stacks:${replacement}`))).toEqual([
      4, 7, 30
    ])
    expect(state().pendingExchange).toBeNull()
  } finally {
    vi.useRealTimers()
  }
})

test('exchange.both-halves-move: a late answer keeps the chips from an observed exact transfer', () => {
  vi.useFakeTimers()
  try {
    const room = fresh()
    const table = createTable()
    const state = table.store.getState
    const view = () => saidTo('0', room.t)
    table.hear(view())
    const carried = chipsIn(state().things, 'stacks:0', 'white').slice(0, 10)
    table.move(take(state().things, carried), 0)
    table.store.setState({ target: targetAtPlace(state(), 'stacks:1') })
    const offered = offeredAt(state(), 'stacks:1')
    if (offered.does !== 'exchange') throw Error('missing offer')
    const quote = exchangeRequest(offered, false)
    expect(table.sendExchange(quote)).toBe(true)
    localExchange(room.t, '0', quote)
    table.hear(view())
    localExchange(room.t, '0', {
      ...quote,
      seq: 1,
      with: '2',
      c: quote.back,
      back: quote.c
    })
    table.hear(view())
    table.refuse(true, 'late', quote)
    vi.runAllTimers()
    expect(state().why).toEqual({ why: 'table changed' })
    expect(state().pendingExchange).toBeNull()
    expect(state().trips.size).toBe(0)
    for (const chip of carried)
      expect(state().things.find(c => c.id === chip.id)?.place).toBe('stacks:1')
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([4, 8, 20])
  } finally {
    vi.useRealTimers()
  }
})

test('a known acceptance cannot be undone by a stale refusal before its view arrives', () => {
  vi.useFakeTimers()
  try {
    const room = fresh()
    const table = createTable()
    const state = table.store.getState
    const view = () => saidTo('0', room.t)
    table.hear(view())
    const { quote, red } = redOffer(table)
    expect(table.sendExchange(quote)).toBe(true)
    localExchange(room.t, '0', quote)
    table.confirmExchange(quote)
    table.refuse(true, 'late', quote)
    expect(state().pendingExchange?.answered).toBe(true)
    table.hear(view())
    vi.runAllTimers()
    expect(state().pendingExchange).toBeNull()
    expect(state().things.find(c => c.id === red.id)?.place).toBe('stacks:1')
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([4, 7, 30])
    table.refuse(true, 'late', quote)
    expect(state().why).toBeNull()
    expect(count(chipsIn(state().things, 'stacks:0'))).toEqual([4, 7, 30])
  } finally {
    vi.useRealTimers()
  }
})
