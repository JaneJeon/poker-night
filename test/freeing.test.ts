import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'

const seeded =
  (n: number): E.Rng =>
  below => {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) % below
  }

function play(seed: number) {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c']) E.sit(t, id, id)
  E.deal(t, seeded(seed), 0, 'a')
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  return t
}
function roundTwo() {
  const t = play(42)
  const h = t.hand!
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  return t
}
function betAndCall(t: E.Table, n: number, chips: E.Chips) {
  const h = t.hand!
  E.act(t, h.seats[h.turn].id, { k: 'raise', to: n, c: chips })
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'call', c: chips })
}

/** The same bet decomposition the legacy table displays. Check the denominations, not just the worth. */
function sides(h: E.Hand, pot = h.pot) {
  let heap = pot
  const side: Record<string, E.Chips> = {}
  for (const s of h.seats)
    if (s.bet > 0) {
      const p = s.put ?? E.NONE
      const own =
        p.every((n, i) => n >= 0 && n <= heap[i]) && E.worth(p) === s.bet
          ? p
          : E.exact(heap, s.bet)
      if (own) {
        side[s.id] = own
        heap = E.plus(heap, own, -1)
      }
    }
  return { heap, side }
}

function removeLate(t: E.Table) {
  E.sit(t, 'd', 'd')
  const before = E.total(t)
  const paper = E.paper(t).map(({ name, chips, net }) => ({ name, chips, net }))
  E.leave(t, 'd')
  const line = t.putAway.find(p => p.name === 'd')!
  expect(E.plus(E.total(t), line.has)).toEqual(before)
  expect(
    E.paper(t).map(({ name, chips, net }) => ({ name, chips, net }))
  ).toEqual(paper)
  return line.has
}

describe('free.chips-to-case and exchange.bet-spot-only-as-last-resort', () => {
  test('the other stacks make change while a 299 all-in stays exactly where it was paid', () => {
    const t = roundTwo()
    const h = t.hand!
    E.act(t, h.seats[h.turn].id, { k: 'raise', to: 299, c: [4, 8, 19] })
    const before = structuredClone(h)
    const who = t.players.find(p => p.chips === 299)!
    expect(removeLate(t)).toEqual([6, 0, 0])
    expect(h).toEqual(before)
    expect(E.player(t, who.id).has).toEqual([2, 16, 39])
    E.sit(t, 'd2', 'd')
    expect(E.player(t, 'd2').chips).toBe(300)
    expect(t.putAway).toHaveLength(0)
  })
  test('the loose heap can make change when no other stack has black chips', () => {
    const t = roundTwo()
    betAndCall(t, 250, [4, 5, 0])
    E.nextCard(t)
    const h = t.hand!
    expect(h.pot).toEqual([12, 15, 3])
    expect(t.players.every(p => p.has[0] === 0)).toBe(true)
    const before = t.players.map(p => p.has)
    expect(removeLate(t)).toEqual([6, 0, 0])
    expect(h.pot).toEqual([10, 23, 23])
    expect(t.players.map(p => p.has)).toEqual(before)
  })
  test('with every big chip on a paid spot, the late entrant can leave without tidying', () => {
    const t = roundTwo()
    betAndCall(t, 299, [4, 8, 19])
    const h = t.hand!
    const before = structuredClone(h)
    expect(removeLate(t)).toEqual(E.CASE)
    expect(h).toEqual(before)
    expect(t.players.every(p => p.chips === 0)).toBe(true)
    E.nextCard(t)
    expect(h.over).toBeTruthy()
    expect(t.players.reduce((n, p) => n + p.chips, 0)).toBe(900)
  })
  test('a real loose red makes change while the already-paid spots stay the same', () => {
    const t = play(28824)
    E.act(t, 'b', { k: 'raise', to: 4 })
    E.act(t, 'c', { k: 'call' })
    E.act(t, 'a', { k: 'call' })
    E.nextCard(t)
    E.swap(t, 'c', 1, 'pot')
    E.act(t, 'c', { k: 'raise', to: 287 })
    E.act(t, 'a', { k: 'call' })
    E.swap(t, 'b', 1, 'pot')
    E.act(t, 'b', { k: 'raise', to: 292 })
    const h = t.hand!
    expect(t.players.map(p => p.has)).toEqual([
      [0, 0, 8],
      [0, 0, 3],
      [0, 0, 8]
    ])
    expect(h.pot).toEqual([12, 24, 41])
    const before = sides(h)
    expect(before).toEqual({
      heap: [0, 1, 5],
      side: { a: [4, 8, 7], b: [4, 7, 22], c: [4, 8, 7] }
    })
    // The actual paid mixes are pinned. Only the loose red changes places.
    expect(removeLate(t)).toEqual([4, 9, 10])
    expect(sides(h)).toEqual({ heap: [0, 0, 15], side: before.side })
    expect(h.pot).toEqual([12, 23, 51])
  })
})

test('free.late-keeps-won-heap: freeing a nonparticipant leaves another winner’s uncollected heap intact', () => {
  const t = roundTwo()
  betAndCall(t, 299, [4, 8, 19])
  E.nextCard(t)
  const h = t.hand!
  const over = structuredClone(h.over!)
  const winner = t.players.find(p => p.chips === 900)!
  expect(winner.has).toEqual([12, 24, 60])
  expect(E.stacks(t, winner.id)).toEqual(E.NONE)
  expect(removeLate(t)).toEqual(E.CASE)
  expect(h.over).toEqual(over)
  expect(winner.has).toEqual([12, 24, 60])
  expect(E.stacks(t, winner.id)).toEqual(E.NONE)
  E.stackWinnings(t, winner.id)
  expect(E.stacks(t, winner.id)).toEqual([12, 24, 60])
})

test('free.retiring-hand-collects: when freeing a participant clears a completed hand, its collected winnings can make the change needed for the next deal', () => {
  // This is the chip distribution reached by the existing seeded paper test, just before a side-pot hand.
  const t = E.newTable()
  for (const id of ['d', 'c', 'b']) E.sit(t, id, id)
  const holdings: E.Chips[] = [
    [0, 0, 50],
    [7, 30, 50],
    [8, 0, 0]
  ]
  t.players.forEach((p, i) => {
    p.has = holdings[i]
    p.chips = E.worth(p.has)
  })
  t.putAway.push({ name: 'x', has: [1, 0, 0], lent: 0 })
  E.deal(t, seeded(1), 0, 'd')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  E.act(t, 'b', { k: 'raise', to: 399 })
  E.act(t, 'd', { k: 'call' })
  E.act(t, 'c', { k: 'call' })
  E.nextCard(t)
  expect(h.over!.got).toEqual({ d: [3, 0, 0], c: [11, 9, 60] })
  expect(E.stacks(t, 'd')).toEqual(E.NONE)
  expect(E.player(t, 'b').chips).toBe(0)
  E.leave(t, 'c')
  expect(t.hand).toBeNull()
  expect(E.player(t, 'd').has).toEqual([0, 5, 100])
  expect(t.putAway.find(p => p.name === 'c')!.has).toEqual([15, 25, 0])
  E.lend(t, 'd', 'b', [0, 5, 0])
  E.deal(t, seeded(10))
  expect(t.hand!.pot).toEqual([0, 0, 2])
})
