import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { planExchange, type ExchangePlan } from '../src/exchange.ts'
import { Room, type Message } from '../src/room.ts'

function roomWith(...mixes: E.Chips[]) {
  const room = new Room(undefined, 1)
  mixes.forEach((has, i) => {
    const id = String(i)
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    Object.assign(E.player(room.t, id), { has, chips: E.worth(has) })
  })
  return room
}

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
    c: [0, 5, 0],
    has: [1, 0, 50],
    own: [0, 5, 20],
    plan: { get: [1, 0, 0], by: [3] }
  },
  {
    c: [0, 2, 0],
    has: [0, 0, 40],
    own: [0, 2, 20],
    plan: { get: [0, 0, 20], by: [1, 1] }
  },
  {
    c: [0, 0, 20],
    has: [0, 2, 0],
    own: [0, 0, 20],
    plan: { get: [0, 2, 0], by: [2, 2] }
  }
]

test.each(cases)(
  'exchange.both-halves-before: $c for chips in $has',
  ({ c, has, own, plan }) => {
    expect(planExchange(c, has, own)).toEqual(plan)
    if (!plan) return
    const room = roomWith(own, has)
    const before = E.total(room.t)
    for (const k of plan.by)
      expect(room.take('0', { t: 'swap', with: '1', k })).toBe(true)
    expect(E.player(room.t, '0').has).toEqual(
      E.plus(E.plus(own, c, -1), plan.get)
    )
    expect(E.player(room.t, '1').has).toEqual(
      E.plus(E.plus(has, plan.get, -1), c)
    )
    expect(E.total(room.t)).toEqual(before)
  }
)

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
})

test('chip.keeps-entered-offer: an exact return remains available when a new return becomes possible', () => {
  const held: E.Chips = [0, 5, 0]
  const own: E.Chips = [0, 5, 20]
  const before: E.Chips = [0, 5, 50]
  const after: E.Chips = [1, 0, 50]
  const first = planExchange(held, before, own)!
  expect(first).toEqual({ get: [0, 0, 50], by: [1, 1, 1, 1, 1] })
  expect(planExchange(held, after, own)).toEqual({ get: [1, 0, 0], by: [3] })
  const exact = planExchange(held, after, own, first.get)!
  expect(exact).toEqual(first)
  const room = roomWith(own, after)
  for (const k of exact.by) room.take('0', { t: 'swap', with: '1', k })
  expect(E.player(room.t, '0').has).toEqual([0, 0, 70])
  expect(planExchange(held, [1, 0, 40], own, first.get)).toBeNull()
})

test('chip.keeps-entered-offer: the same quoted return can need a different swap sequence', () => {
  const held: E.Chips = [1, 0, 0]
  const own: E.Chips = [1, 8, 0]
  const first = planExchange(held, [0, 4, 20], own)!
  expect(first).toEqual({ get: [0, 4, 10], by: [0] })
  expect(planExchange(held, [0, 5, 10], own, first.get)).toEqual({
    get: first.get,
    by: [0, 1]
  })
})
