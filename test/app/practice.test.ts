import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  practice,
  resetPractice,
  leavePractice
} from '../../src/app/talk/practice.ts'
import type { Said } from '../../src/app/things/said.ts'
import * as E from '../../src/engine.ts'
import { sourceFor } from '../../src/stack-layout.ts'
import { blockedDeal } from '../../src/app/signs/lit.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { createTable } from '../../src/app/state/play.ts'

function arrive() {
  const heard: Said[] = []
  const refused = vi.fn()
  const talk = practice({
    said: t => heard.push(t),
    refused,
    glimpse: () => {}
  })
  vi.advanceTimersByTime(0)
  return { talk, now: () => heard.at(-1)!, refused }
}
const store = new Map<string, string>()
beforeEach(() => {
  vi.useFakeTimers()
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value)
  })
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('single player', () => {
  it('a depleted saved practice hand waits for actual ante change even when a bot has the deck', () => {
    const table = E.newTable()
    const mixes: E.Chips[] = [
      [1, 0, 0],
      [4, 3, 0],
      [1, 0, 0],
      [0, 0, 0]
    ]
    for (const [i, id] of ['you', '1', '2', '3'].entries()) {
      E.sit(table, id, i ? `~${i}` : '~me')
      Object.assign(E.player(table, id), {
        has: mixes[i],
        chips: E.worth(mixes[i])
      })
    }
    table.dealer = '1'
    // A historical depleted save can still be loaded. Its case reserve is
    // unavailable for an ordinary exchange between the players.
    table.putAway = [
      { name: 'B', has: [15, 28, 0], lent: 100 },
      { name: 'A', has: [0, 6, 80], lent: -100 }
    ]
    expect(E.canDeal(table, '1', ['you', '1', '2'])).toBe(false)
    store.set('react-practice-v1', JSON.stringify({ table, wants: null }))
    const first = arrive()
    const before = first.now()
    expect(before).toMatchObject({
      dealer: '1',
      deal: false,
      dealBlocked: 'change',
      dealBlockedFor: 'you'
    })
    const view = createTable()
    view.hear(before)
    expect(buttons(view.store.getState())).toEqual([])
    expect(blockedDeal(view.store.getState())).toEqual({
      why: 'ante needs change'
    })
    view.stop()
    const saved = store.get('react-practice-v1')
    first.talk.say({ t: 'deal', v: before.v })
    expect(first.refused).toHaveBeenCalledWith('change', expect.anything())
    expect(first.now()).toEqual(before)
    expect(store.get('react-practice-v1')).toBe(saved)
    first.talk.leave()

    // Restart still requires a deliberate choice, after which ordinary play works.
    resetPractice()
    const fresh = arrive()
    expect(fresh.now().deal).toBe(true)
    expect(fresh.now().dealBlocked).toBeUndefined()
    expect(fresh.now().dealBlockedFor).toBeUndefined()
    fresh.talk.say({ t: 'deal', v: fresh.now().v })
    expect(fresh.now().hand?.pot).toEqual([0, 0, 4])
    fresh.talk.leave()
  })

  it('reload.stays: the same cards, chips and choices are heard after returning', () => {
    const first = arrive()
    expect(first.now().players.map(p => p.name)).toEqual([
      '~me',
      '~1',
      '~2',
      '~3'
    ])
    first.talk.say({ t: 'deal', v: first.now().v })
    const hand = first.now().hand!
    const cards = hand.seats
      .find(s => s.id === 'you')!
      .down!.slice(0, 2) as number[]
    first.talk.say({ t: 'pick', cards, no: hand.no, n: hand.n })
    const before = first.now()
    expect(before.hand?.seats.find(s => s.id === 'you')?.up).toEqual(cards)
    first.talk.leave()
    vi.advanceTimersByTime(5000)
    const returned = arrive()
    expect(returned.now()).toEqual(before)
    vi.advanceTimersByTime(3000)
    expect(
      returned.now().hand?.seats.filter(s => s.ready).length
    ).toBeGreaterThan(1)
    returned.talk.leave()
  })

  it('solo.not-a-room: Start over replaces the saved table and stops old bots', () => {
    const first = arrive()
    first.talk.say({ t: 'deal', v: first.now().v })
    expect(first.now().hand).not.toBeNull()
    resetPractice()
    vi.advanceTimersByTime(10000)
    const fresh = arrive()
    expect(fresh.now().hand).toBeNull()
    expect(fresh.now().players.map(p => p.chips)).toEqual([300, 300, 300, 300])
    fresh.talk.leave()
    first.talk.leave()
  })

  it('leaving folds the hand instead of starting over', () => {
    const first = arrive()
    first.talk.say({ t: 'deal', v: first.now().v })
    leavePractice()
    first.talk.leave()
    const returned = arrive()
    expect(returned.now().hand?.seats.find(s => s.id === 'you')?.folded).toBe(
      true
    )
    expect(returned.now().players.map(p => p.chips)).toEqual([
      299, 299, 299, 299
    ])
    returned.talk.leave()
  })
})

function atBet() {
  const table = E.newTable()
  for (const [i, id] of ['you', '1', '2', '3'].entries())
    E.sit(table, id, i ? `~${i}` : '~me')
  E.deal(table, () => 0, Date.now(), 'you')
  const hand = table.hand!
  for (const seat of hand.seats) E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  while (!hand.due) E.act(table, hand.seats[hand.turn].id, { k: 'check' })
  E.nextCard(table)
  while (hand.seats[hand.turn].id !== 'you')
    E.act(table, hand.seats[hand.turn].id, { k: 'check' })
  return table
}

it('single player keeps the selected sparse stack after payment and reload', () => {
  const table = atBet()
  // A save from an old writer lacks the marker even if its denomination totals match.
  E.player(table, 'you').columns = [[4], [8], [9, 10]]
  store.set('react-practice-v1', JSON.stringify({ table, wants: null }))
  const first = arrive()
  const own = () => first.now().players.find(p => p.id === 'you')!
  const generation = first.now().stackGeneration!
  expect(generation).toBeGreaterThan(0)
  expect(own().columns![2]).toEqual([10, 9])
  const { no, n } = first.now().hand!
  const source = { take: { w0: 8 }, from: { w0: 10 }, generation }
  first.talk.say({
    t: 'act',
    no,
    n,
    move: {
      k: 'raise',
      to: 8,
      c: [0, 0, 8],
      source: { ...source, generation: generation - 1 }
    }
  })
  expect(first.refused).toHaveBeenCalledWith('late', expect.anything())
  expect(own().columns![2]).toEqual([10, 9])
  first.talk.say({
    t: 'act',
    no,
    n,
    move: { k: 'raise', to: 8, c: [0, 0, 8], source }
  })
  expect(own().columns![2]).toEqual([2, 9])
  expect(first.now().hand!.did!.source).toEqual({ w0: 8 })
  const before = first.now()
  first.talk.leave()
  const returned = arrive()
  expect(returned.now()).toEqual(before)
  resetPractice()
  returned.talk.leave()
  const fresh = arrive()
  expect(fresh.now().stackGeneration).not.toBe(generation)
  expect(fresh.now().players.every(p => p.chips === 300)).toBe(true)
  fresh.talk.leave()
})

it('single player checks source generations before a transfer or exchange receipt', () => {
  const table = atBet()
  const initial = Date.now()
  store.set(
    'react-practice-v1',
    JSON.stringify({ table, wants: null, stackGeneration: initial })
  )
  const first = arrive()
  const generation = first.now().stackGeneration!
  const source = sourceFor(E.columnsOf(table, 'you'), { r0: 1 }, generation)
  const stale = { ...source, generation: generation - 1 }
  const before = first.now()
  first.talk.say({
    t: 'lend',
    to: '1',
    c: [0, 1, 0],
    source: stale
  })
  const quote = {
    t: 'exchange' as const,
    from: 'you',
    seq: 0,
    with: '1',
    c: [0, 1, 0] as E.Chips,
    back: [0, 0, 10] as E.Chips,
    no: table.hand!.no
  }
  first.talk.say({ ...quote, source: stale })
  expect(first.refused).toHaveBeenCalledTimes(2)
  expect(first.now()).toEqual(before)
  first.talk.say({ ...quote, source })
  expect(first.now().exchangeSeq).toBe(1)
  expect(first.now().news?.source).toEqual({ r0: 1 })
  first.talk.leave()
})

it('a practice writer that kept the old marker but changed the decision loses the old physical source', () => {
  const table = atBet()
  store.set('react-practice-v1', JSON.stringify({ table, wants: null }))
  const first = arrive()
  const generation = first.now().stackGeneration!
  const { no, n } = first.now().hand!
  first.talk.say({
    t: 'act',
    no,
    n,
    move: {
      k: 'raise',
      to: 8,
      c: [0, 0, 8],
      source: { take: { w0: 8 }, from: { w0: 10 }, generation }
    }
  })
  expect(first.now().players.find(p => p.id === 'you')!.columns![2]).toEqual([
    2, 9
  ])
  first.talk.leave()
  const old = JSON.parse(store.get('react-practice-v1')!) as { table: E.Table }
  // An old writer did not update the saved column layout. The equal holdings
  // do not authorize the old locations after a new exchange.
  old.table.news = { n: (old.table.news?.n ?? 0) + 2, k: 'swap', who: 'you' }
  store.set('react-practice-v1', JSON.stringify(old))
  const returned = arrive()
  expect(returned.now().stackGeneration).not.toBe(generation)
  expect(returned.now().players.find(p => p.id === 'you')!.columns![2]).toEqual(
    [10, 1]
  )
  returned.talk.leave()
})
