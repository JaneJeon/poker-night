import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { planExchange, type ExchangePlan } from '../src/exchange.ts'
import { Room, type Message } from '../src/room.ts'
import { exchangeFor } from '../src/app/things/exchange.ts'
import { offerAt } from '../src/app/things/offers.ts'
import { take } from '../src/app/things/hand.ts'
import { createTable } from '../src/app/state/play.ts'
import type { Said } from '../src/app/things/said.ts'
import { chipsIn, count } from '../src/app/things/thing.ts'

import { roomWith } from './exchange-fixture.ts'

const cases: {
  c: E.Chips
  has: E.Chips
  own: E.Chips
  plan: ExchangePlan | null
}[] = [
  {
    c: [1, 0, 0],
    has: [0, 4, 20],
    own: [1, 8, 0],
    plan: { get: [0, 4, 10], by: [0] }
  },
  {
    c: [1, 0, 0],
    has: [0, 5, 20],
    own: [1, 8, 0],
    plan: { get: [0, 4, 10], by: [0, 1] }
  },
  {
    c: [1, 0, 0],
    has: [0, 6, 20],
    own: [1, 0, 20],
    plan: { get: [0, 5, 0], by: [0] }
  },
  {
    c: [1, 0, 0],
    has: [0, 3, 20],
    own: [1, 8, 0],
    plan: { get: [0, 3, 20], by: [0] }
  },
  {
    c: [1, 0, 0],
    has: [0, 0, 50],
    own: [1, 8, 0],
    plan: { get: [0, 0, 50], by: [0] }
  },
  { c: [1, 0, 0], has: [0, 3, 10], own: [1, 8, 0], plan: null },
  {
    c: [2, 0, 0],
    has: [0, 8, 20],
    own: [2, 0, 0],
    plan: { get: [0, 8, 20], by: [0, 0] }
  },
  {
    c: [0, 5, 0],
    has: [1, 0, 50],
    own: [0, 5, 0],
    plan: { get: [0, 0, 50], by: [1, 1, 1, 1, 1] }
  },
  {
    c: [0, 5, 0],
    has: [1, 0, 50],
    own: [0, 5, 20],
    plan: { get: [1, 0, 0], by: [3] }
  },
  {
    c: [0, 0, 20],
    has: [0, 2, 0],
    own: [0, 0, 20],
    plan: { get: [0, 2, 0], by: [2, 2] }
  },
  { c: [1, 0, 0], has: [0, 4, 9], own: [1, 8, 0], plan: null },
  {
    c: [2, 0, 0],
    has: [0, 7, 30],
    own: [2, 8, 0],
    plan: { get: [0, 7, 30], by: [0, 0] }
  },
  {
    c: [2, 0, 0],
    has: [0, 4, 60],
    own: [2, 8, 0],
    plan: { get: [0, 4, 60], by: [0, 0] }
  },
  { c: [2, 0, 0], has: [0, 9, 9], own: [2, 8, 0], plan: null },
  {
    c: [0, 2, 0],
    has: [0, 0, 40],
    own: [0, 2, 20],
    plan: { get: [0, 0, 20], by: [1, 1] }
  }
]

test.each(cases)(
  'exchange.both-halves-before: the shown return is exactly what the room gives for $c from $has',
  ({ c, has, own, plan }) => {
    expect(planExchange(c, has, own)).toEqual(plan)
    expect(exchangeFor(c, E.plus(own, c, -1), has)).toEqual(
      plan && { gets: plan.get }
    )
    if (!plan) return
    const room = roomWith(own, has)
    const before = E.total(room.t)
    for (const k of plan.by)
      expect(room.take('0', { t: 'swap', k, with: '1' })).toBe(true)
    expect(E.player(room.t, '0').has).toEqual(
      E.plus(E.plus(own, c, -1), plan.get)
    )
    expect(E.player(room.t, '1').has).toEqual(
      E.plus(E.plus(has, plan.get, -1), c)
    )
    expect(E.total(room.t)).toEqual(before)
  }
)

test('exchange.both-halves-before: the React owner sees the exact return while offering a black from a collected won heap', () => {
  const room = roomWith([1, 8, 1], [0, 4, 21], [1, 0, 1])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due)
    E.act(t, turn(), turn() === '1' ? { k: 'fold' } : { k: 'check' })
  E.nextCard(t)
  E.act(t, turn(), { k: 'raise', to: 50, c: [1, 0, 0] })
  E.act(t, turn(), { k: 'call', c: [1, 0, 0] })
  while (!h.over) {
    if (h.due) E.nextCard(t)
    else E.act(t, turn(), { k: 'check' })
  }
  const id = h.over.win
  expect(h.over.got[id]).toEqual([2, 0, 3])
  expect(E.stacks(t, '1')).toEqual([0, 4, 20])
  E.stackWinnings(t, id)
  const said: Said = structuredClone({
    ...E.view(t, id, () => true),
    me: id,
    exchangeSeq: 0,
    deal: false,
    skipIn: {}
  })
  const table = createTable()
  table.hear(said)
  const chips = chipsIn(table.store.getState().things, `stacks:${id}`, 'black')
  const things = take(table.store.getState().things, [chips.at(-1)!])
  expect(count(chipsIn(things, 'fingers'))).toEqual([1, 0, 0])
  const quote = offerAt('stacks:1', said, things)
  expect(quote).toMatchObject({
    does: 'exchange',
    gets: [0, 4, 10],
    give: [1, 0, 0]
  })
  if (quote.does !== 'exchange') throw Error('exchange missing')
  const before = E.total(t)
  const own = E.player(t, id).has
  room.take(id, {
    t: 'exchange',
    from: id,
    seq: 0,
    with: quote.with,
    c: quote.give,
    back: quote.gets,
    no: quote.no,
    fromWon: true,
    i: 'quote'
  })
  expect(E.stacks(t, id)).toEqual(
    E.plus(E.plus(own, [1, 0, 0], -1), quote.gets)
  )
  expect(E.stacks(t, '1')).toEqual([1, 0, 10])
  expect(E.total(t)).toEqual(before)
})

test('exchange.not-possible-goes-back: the React heap does not promise black change when another person can change it in round 1', () => {
  const room = roomWith([1, 0, 1], [0, 4, 21])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1'])
  t.hand!.pot = [0, 5, 0]
  const said: Said = structuredClone({
    ...E.view(t, '0', () => true),
    me: '0',
    exchangeSeq: 0,
    deal: false,
    skipIn: {}
  })
  const table = createTable()
  table.hear(said)
  const initial = table.store.getState().things
  const things = take(initial, [chipsIn(initial, 'stacks:0', 'black')[0]])
  expect(offerAt('heap', said, things).does).toBe('nothing')
  expect(offerAt('stacks:1', said, things)).toMatchObject({
    does: 'exchange',
    gets: [0, 4, 10],
    give: [1, 0, 0]
  })
  expect(() => room.take('0', { t: 'swap', with: 'pot', k: 0 })).toThrow('none')
})

test('exchange.both-halves-before: a black pulled off the won heap returns four reds and ten whites', () => {
  const room = roomWith([1, 8, 1], [0, 4, 21], [1, 0, 1])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due)
    E.act(t, turn(), turn() === '1' ? { k: 'fold' } : { k: 'check' })
  E.nextCard(t)
  E.act(t, turn(), { k: 'raise', to: 50, c: [1, 0, 0] })
  E.act(t, turn(), { k: 'call', c: [1, 0, 0] })
  while (!h.over) {
    if (h.due) E.nextCard(t)
    else E.act(t, turn(), { k: 'check' })
  }
  const id = h.over.win
  const held: E.Chips = [1, 0, 0]
  expect(h.over.got[id]).toEqual([2, 0, 3])
  expect(E.stacks(t, '1')).toEqual([0, 4, 20])
  const own = E.player(t, id).has
  const before = E.total(t)
  const messages: Message[] = []

  const plan = planExchange(held, E.stacks(t, '1'), own)!
  expect(plan).toEqual({ get: [0, 4, 10], by: [0] })
  const atomic = new Room({ text: room.text(), v: 1, heard: {} })
  const quote = {
    t: 'exchange',
    from: id,
    seq: 0,
    with: '1',
    c: held,
    back: plan.get,
    no: h.no,
    fromWon: true,
    i: 'won'
  }
  const beforeRefusal = atomic.text()
  expect(() => atomic.take(id, { ...quote, back: [0, 3, 20] })).toThrow('none')
  expect(atomic.text()).toBe(beforeRefusal)
  expect(atomic.take(id, quote)).toBe(true)
  expect(atomic.t.hand!.over!.stacked).toEqual([id])
  expect(E.stacks(atomic.t, id)).toEqual(
    E.plus(E.plus(own, held, -1), plan.get)
  )
  const next = new Room({ text: room.text(), v: 1, heard: {} })
  E.deal(next.t, () => 0, 1, id, [id, '1'])
  const beforeLate = next.text()
  expect(() => next.take(id, quote)).toThrow('late')
  expect(next.text()).toBe(beforeLate)
  for (const k of plan.by) {
    const message = { t: 'swap', with: '1', k, fromWon: h.no }
    messages.push(message)
    expect(room.take(id, message)).toBe(true)
  }
  expect(messages).toEqual([{ t: 'swap', with: '1', k: 0, fromWon: h.no }])
  expect(h.over.stacked).toEqual([id])
  expect(E.stacks(t, id)).toEqual(E.plus(E.plus(own, held, -1), plan.get))
  expect(E.stacks(t, '1')).toEqual([1, 0, 10])
  expect(E.total(t)).toEqual(before)
})

test('owe.short-of-a-colour: the main exchange quote matches the actual mixed return', () => {
  const room = roomWith([1, 0, 0], [0, 4, 20])
  const quote = E.changer(room.t, '0', 0)!
  expect(quote.get).toEqual([0, 4, 10])
  room.take('0', { t: 'swap', with: '1', k: quote.k })
  expect(E.player(room.t, '0').has).toEqual(quote.get)
})

test('exchange.not-possible-goes-back: the heap does not offer a black exchange while a person can make it in round 1', () => {
  const room = roomWith([1, 0, 1], [0, 4, 21])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1'])
  t.hand!.pot = [0, 5, 0]
  expect(E.changer(t, '0', 0)?.get).toEqual([0, 4, 10])
  expect(() => room.take('0', { t: 'swap', with: 'pot', k: 0 })).toThrow('none')
  const saved = room.text()
  expect(() =>
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: 'pot',
      c: [1, 0, 0],
      back: [0, 5, 0],
      no: t.hand!.no,
      i: 'pot'
    })
  ).toThrow('none')
  expect(room.text()).toBe(saved)
})

test.each(cases)(
  'exchange.both-halves-move: $c for chips in $has is one act',
  ({ c, has, own, plan }) => {
    if (!plan) return
    const room = roomWith(own, has)
    const n = room.t.news!.n
    const total = E.total(room.t)
    expect(
      room.take('0', {
        t: 'exchange',
        from: '0',
        seq: 0,
        with: '1',
        c,
        back: plan.get,
        no: null,
        i: 'quoted'
      })
    ).toBe(true)
    expect(E.player(room.t, '0').has).toEqual(
      E.plus(E.plus(own, c, -1), plan.get)
    )
    expect(E.player(room.t, '1').has).toEqual(
      E.plus(E.plus(has, plan.get, -1), c)
    )
    expect(room.t.news!.n).toBe(n + 1)
    expect(E.total(room.t)).toEqual(total)
  }
)
