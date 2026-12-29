import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { Room } from '../../src/room.ts'
import { exchangeRequest } from '../../src/app/things/offers.ts'
import { targetAtPlace, offeredAt } from '../../src/app/state/target.ts'
import {
  quoteWithRecipient,
  visibleRecipientHold
} from '../../src/app/things/exchange-stacks.ts'
import { comingBack } from '../../src/app/signs/landings.ts'
import { sourceFor, packed } from '../../src/stack-layout.ts'
import { createTable } from '../../src/app/state/play.ts'
import { gestures, liftedChips } from '../../src/app/state/glimpses.ts'
import { stackSource } from '../../src/app/things/stack-places.ts'
import { chipsIn } from '../../src/app/things/thing.ts'
import {
  stackFromTop,
  take,
  layOut,
  takeBack
} from '../../src/app/things/hand.ts'
import type { Said } from '../../src/app/things/said.ts'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function start(column = 0, fullWhite = false) {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c']) E.sit(t, id, id)
  E.deal(t, () => 0, Date.now(), 'a')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  const who = h.seats[h.turn].id
  const [other, third] = t.players.filter(p => p.id !== who).map(p => p.id)
  if (fullWhite)
    for (const [id, delta] of [
      [who, 1],
      [third, -1]
    ] as const) {
      const p = E.player(t, id)
      p.has = E.plus(p.has, [0, 0, 1], delta)
      p.chips = E.worth(p.has)
      p.columns = packed(p.has)
    }
  const said = (id: string): Said =>
    structuredClone({
      ...E.view(t, id, () => true),
      me: id,
      exchangeSeq: t.exchanges?.[id]?.seq ?? 0,
      deal: false,
      skipIn: {},
      stackGeneration: 0
    })
  const mine = createTable()
  const theirs = createTable()
  const heard = gestures(theirs.store)
  mine.hear(said(who))
  heard.hear(said(other))
  theirs.hear(said(other))
  const own = () => mine.store.getState().things
  const see = () => theirs.store.getState()
  const selection = stackFromTop(own(), who, 'white', column).slice(0, 8)
  const peered = stackFromTop(see().things, who, 'white', column).slice(0, 8)
  const requested = sourceFor(E.columnsOf(t, who), { [`w${column}`]: 8 }, 0)
  mine.move(layOut(take(own(), selection)), 0)
  const glimpse = {
    held: [0, 0, 8] as E.Chips,
    source: requested.take,
    from: requested.from,
    generation: 0,
    no: h.no,
    n: h.n,
    v: t.v,
    atNews: t.news?.n ?? 0
  }
  heard.glimpse(who, glimpse)
  const update = () => {
    mine.hear(said(who))
    heard.hear(said(other))
    theirs.hear(said(other))
    vi.advanceTimersByTime(900)
  }
  const spaces = (things: ReturnType<typeof own>) =>
    chipsIn(things, `stacks:${who}`, 'white')
      .map(c => c.spot)
      .sort((a, b) => a - b)
  return {
    t,
    h,
    who,
    third,
    other,
    mine,
    theirs,
    heard,
    own,
    see,
    selection,
    peered,
    requested,
    glimpse,
    said,
    update,
    spaces
  }
}

test('actual selected first stack pays eight, and the observer moves those same chips', () => {
  const f = start()
  expect(f.spaces(f.own())).toEqual([0, 1, 10, 11, 12, 13, 14, 15, 16, 17, 18])
  expect(liftedChips(f.see()).sort()).toEqual(f.peered.map(c => c.id).sort())
  expect(
    stackSource(f.said(f.who), chipsIn(f.own(), 'cloth'), [0, 0, 8])
  ).toEqual(f.requested)
  E.swap(f.t, f.third, 0, f.who)
  f.update()
  expect(chipsIn(f.own(), 'cloth')).toHaveLength(8)
  expect(liftedChips(f.see()).sort()).toEqual(f.peered.map(c => c.id).sort())
  E.act(f.t, f.who, { k: 'raise', to: 8, c: [0, 0, 8], source: f.requested })
  f.t.v++
  f.update()
  const expected = [0, 1, 10, 11, 12, 13, 14, 15, 16, 17, 18]
  expect(f.spaces(f.own())).toEqual(expected)
  expect(f.spaces(f.see().things)).toEqual(expected)
  expect(
    chipsIn(f.see().things, `bet:${f.who}`, 'white')
      .map(c => c.id)
      .sort()
  ).toEqual(f.peered.map(c => c.id).sort())
  f.theirs.hear({
    ...f.said(f.other),
    stackSources: undefined,
    stackGeneration: undefined
  })
  expect(f.spaces(f.see().things)).toEqual(
    Array.from({ length: 11 }, (_, i) => i)
  )
  expect(f.see().trips.size).toBe(0)
  expect(f.see().snap).toBe(true)
})

test('a trade touching a selected column returns the staged source before it changes', () => {
  const f = start()
  E.swap(f.t, f.third, 1, f.who)
  f.update()
  expect(chipsIn(f.own(), 'cloth')).toHaveLength(0)
  expect(f.spaces(f.own())).toEqual(Array.from({ length: 9 }, (_, i) => i))
  expect(liftedChips(f.see())).toHaveLength(0)
})

test('the remainder of a partial call is selected after the actual laid chips', () => {
  const f = start()
  const selected = chipsIn(f.own(), 'cloth').slice(0, 2)
  expect(stackSource(f.said(f.who), selected, [0, 0, 8])).toEqual({
    take: { w0: 2, w1: 6 },
    from: { w0: 10, w1: 9 },
    generation: 0
  })
})

test('putting one of the laid chips back fills the visible stack from the bottom', () => {
  const f = start()
  f.mine.move(takeBack(f.own(), f.who, 'white'), 0)
  expect(f.spaces(f.own())).toEqual([
    0, 1, 2, 10, 11, 12, 13, 14, 15, 16, 17, 18
  ])
  const laid = chipsIn(f.own(), 'cloth')
  expect(laid.map(c => c.from).sort((a, b) => a! - b!)).toEqual([
    3, 4, 5, 6, 7, 8, 9
  ])
  expect(stackSource(f.said(f.who), laid, [0, 0, 7])).toEqual({
    take: { w0: 7 },
    from: { w0: 10 },
    generation: 0
  })
})

test('the first accepted old decision after a rollback has no known source to animate', () => {
  const f = start()
  const old = () => ({
    ...f.said(f.other),
    stackSources: undefined,
    stackGeneration: undefined
  })
  f.theirs.hear(old())
  expect(f.see().trips.size).toBe(0)
  E.act(f.t, f.who, { k: 'raise', to: 8, c: [0, 0, 8] })
  f.t.v++
  f.theirs.hear(old())
  expect(f.spaces(f.see().things)).toEqual(
    Array.from({ length: 11 }, (_, i) => i)
  )
  expect(f.see().trips.size).toBe(0)
  expect(f.see().snap).toBe(true)
})

test('a real selected source and visible recipient gesture share the same atomic quote and returned chips', () => {
  const f = start(1)
  const buyer = f.theirs.store.getState()
  const red = stackFromTop(buyer.things, f.other, 'red', 0).slice(0, 1)
  f.theirs.move(take(buyer.things, red), 0)
  const place = `stacks:${f.who}` as const
  f.theirs.store.setState({ target: targetAtPlace(f.see(), place) })
  const offer = offeredAt(f.see(), place)
  if (offer.does !== 'exchange') throw Error('missing quote')
  const quote = quoteWithRecipient(f.see(), exchangeRequest(offer, false))
  expect(quote.source).toEqual(
    sourceFor(E.columnsOf(f.t, f.other), { r0: 1 }, 0)
  )
  expect(quote.recipientHold).toMatchObject({
    take: { w1: 8 },
    from: { w1: 9 },
    generation: 0
  })
  const returned = stackFromTop(f.see().things, f.who, 'white', 0)
    .map(c => c.id)
    .sort()
  expect(comingBack(f.see(), place).sort()).toEqual(returned)
  const room = new Room()
  room.t = f.t
  room.playerOf[f.other] = f.other
  f.theirs.releaseExchange(quote)
  expect(room.take(f.other, { ...quote, i: 'actual' })).toBe(true)
  f.update()
  f.theirs.confirmExchange(quote)
  vi.advanceTimersByTime(900)
  expect(f.t.news?.recipientSource).toEqual({ w0: 10 })
  expect(chipsIn(f.own(), 'cloth')).toHaveLength(8)
  expect(f.spaces(f.own())).toEqual([10])
  expect(
    chipsIn(f.see().things, `stacks:${f.other}`, 'white')
      .filter(c => returned.includes(c.id))
      .map(c => c.id)
      .sort()
  ).toEqual(returned)
})

test('an identical exchange from an older tab does not take the chips held for a refused quote', () => {
  const room = new Room()
  for (const id of ['a', 'b', 'c']) {
    E.sit(room.t, id, id)
    room.playerOf[id] = id
  }
  const view = () => room.said('a')!
  const table = createTable()
  const state = table.store.getState
  table.hear(view())
  vi.runAllTimers()
  const held = stackFromTop(state().things, 'a', 'white', 0)
  const ids = held.map(c => c.id).sort()
  table.move(take(state().things, held), 0)
  const place = 'stacks:b' as const
  table.store.setState({ target: targetAtPlace(state(), place) })
  const offer = offeredAt(state(), place)
  if (offer.does !== 'exchange') throw Error('missing quote')
  const quote = exchangeRequest(offer, false)
  expect(quote.source?.take).toEqual({ w0: 10 })
  expect(table.sendExchange(quote)).toBe(true)

  // The owner used the old page in another tab. It takes ten from the last stack.
  expect(room.take('a', { t: 'swap', k: 2, with: 'b', i: 'old-swap' })).toBe(
    true
  )
  expect(E.columnsOf(room.t, 'a')[2]).toEqual([10, 0])
  expect(() => room.take('a', { ...quote, i: 'held-quote' })).toThrow('late')
  table.hear(view())
  table.refuse(true, 'late', quote)
  vi.runAllTimers()

  expect(chipsIn(state().things, 'fingers')).toHaveLength(0)
  expect(
    stackFromTop(state().things, 'a', 'white', 0)
      .map(c => c.id)
      .sort()
  ).toEqual(ids)
  expect(state().trips.size).toBe(0)
})

for (const missed of [false, true])
  test(`a delayed old hint cannot select a restored source (${missed ? 'missed' : 'seen'} intervening change)`, () => {
    const f = start(1, true)
    const shown = () => liftedChips(f.see())
    const hint = () =>
      visibleRecipientHold(
        f.see().table!,
        f.who,
        f.see().glimpses,
        f.see().latestNews
      )
    expect(shown()).toHaveLength(8)
    expect(hint()?.take).toEqual({ w1: 8 })
    E.swap(f.t, f.third, 1, f.who)
    if (!missed) f.update()
    E.swap(f.t, f.third, 2, f.who)
    f.update()
    expect(E.columnsOf(f.t, f.who)[2]).toEqual([10, 10])
    expect(shown()).toEqual([])
    f.heard.glimpse(f.who, f.glimpse)
    expect(shown()).toEqual([])
    expect(hint()).toBeUndefined()
    f.heard.glimpse(f.who, { ...f.glimpse, atNews: f.t.news!.n })
    expect(shown()).toHaveLength(8)
    expect(hint()?.atNews).toBe(f.t.news!.n)
  })

test('an unchanged observed lift stays visible but cannot affect a new exchange until renewed', () => {
  const f = start(1)
  E.swap(f.t, f.third, 0, f.who)
  f.update()
  expect(liftedChips(f.see())).toHaveLength(8)
  const hint = () =>
    visibleRecipientHold(
      f.see().table!,
      f.who,
      f.see().glimpses,
      f.see().latestNews
    )
  expect(hint()).toBeUndefined()
  f.heard.glimpse(f.who, { ...f.glimpse, atNews: f.t.news!.n })
  expect(hint()?.take).toEqual({ w1: 8 })
})
