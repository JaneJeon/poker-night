import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import {
  largestWager,
  mainWager,
  type WagerChoice
} from '../../src/app/signs/wager.ts'
import { labels } from '../../src/app/signs/labels.ts'
import { COVERING, ME, roundTwo, owes, current } from '../wager-fixture.ts'

const see = (t: E.Table) => ({
  ...E.view(t, ME, () => true),
  me: ME,
  deal: false
})
const main = (t: E.Table, selected: E.Chips = E.NONE) =>
  mainWager(see(t), selected)
const right = (t: E.Table, selected: E.Chips = E.NONE) =>
  largestWager(see(t), selected)

function commit(table: E.Table, choice: WagerChoice | null) {
  if (!choice || !('move' in choice)) throw Error('expected a wager')
  const total = E.total(table)
  E.act(table, ME, choice.move)
  expect(E.total(table)).toEqual(total)
}

test('button.each-is-sayable: the same cap is a bet or raise for a covering stack', () => {
  for (const raising of [false, true]) {
    const t = roundTwo()
    if (raising) owes(t, 10)
    const choice = right(t, [0, 5, 0])
    expect(choice).toEqual({
      says: raising
        ? { is: 'raise', from: 10, to: 299 }
        : { is: 'bet', n: 299 },
      move: { k: 'raise', to: 299, c: [4, 9, 9] }
    })
    commit(t, choice)
    expect(E.player(t, ME).chips).toBe(282)
    expect(t.hand!.did).toMatchObject({
      k: raising ? 'raise' : 'bet',
      allin: false,
      c: [4, 9, 9]
    })
    expect(labels(see(t), false)).toContainEqual({
      at: 'bet',
      who: ME,
      word: { say: raising ? 'raisedTo' : 'bet', n: 299 }
    })
  }
})

test('allin.chips-on-bet-spot: a staged short call is all in', () => {
  const mixes = [...COVERING]
  ;[mixes[0], mixes[1]] = [mixes[1], mixes[0]]
  const t = owes(roundTwo(mixes), 28)
  expect(right(t)).toBeNull()
  const choice = main(t, [0, 0, 1])
  expect(choice).toEqual({
    says: { is: 'all in', n: 17 },
    move: { k: 'call', c: [0, 0, 17] }
  })
  commit(t, choice)
  expect(E.player(t, ME).has).toEqual(E.NONE)
  expect(t.hand!.did).toMatchObject({ k: 'call', allin: true, c: [0, 0, 17] })
})

test('allin.chips-on-bet-spot: an actual push empties the stacks', () => {
  const mixes: E.Chips[] = [
    [0, 0, 17],
    [8, 16, 21],
    [4, 8, 19],
    [4, 8, 19]
  ]
  const t = roundTwo(mixes)
  expect(right(t, [0, 0, 1])).toEqual({
    says: { is: 'all in', n: 17 },
    move: { k: 'raise', to: 17, c: [0, 0, 17] }
  })
  commit(t, right(t, [0, 0, 1]))
  expect(E.player(t, ME).has).toEqual(E.NONE)
  expect(t.hand!.did).toMatchObject({ k: 'bet', allin: true, n: 17 })
})

test('bet.button-uses-the-chosen-chips: the cap cannot be rounded or paid by replacing a selected white', () => {
  const t = roundTwo([
    [6, 10, 0],
    [4, 4, 27],
    [4, 4, 27],
    [2, 14, 22]
  ])
  expect(see(t).options?.max).toBe(267)
  expect(right(t)).toBeNull()

  const paidWithRed = roundTwo([
    [7, 7, 1],
    [3, 8, 30],
    [3, 8, 28],
    [3, 9, 17]
  ])
  expect(see(paidWithRed).options?.max).toBe(260)
  expect(right(paidWithRed)).toMatchObject({ says: { is: 'bet', n: 260 } })
  expect(right(paidWithRed, [0, 0, 1])).toBeNull()
  expect(main(paidWithRed, [0, 0, 1])).toMatchObject({
    says: { is: 'bet', n: 1 },
    move: { c: [0, 0, 1] }
  })
})

test('owe.short-of-a-colour: the exchange makes the selected call payable without saying a bet', () => {
  const t = owes(
    roundTwo([
      [7, 7, 1],
      [3, 8, 30],
      [3, 8, 28],
      [3, 9, 17]
    ]),
    10
  )
  const selected: E.Chips = [0, 0, 1]
  expect(main(t)).toMatchObject({
    says: { is: 'call', n: 10 },
    move: { c: [0, 1, 0] }
  })
  const choice = main(t, selected)
  if (!choice || !('change' in choice)) throw Error('expected an exchange')
  expect(choice.change.give).toEqual([0, 1, 0])
  expect(choice.change.get).toEqual([0, 0, 10])
  const total = E.total(t)
  const paid = t.hand!.seats.find(s => s.id === ME)!.bet
  E.swap(t, ME, choice.change.k, choice.change.who)
  expect(E.total(t)).toEqual(total)
  expect(t.hand!.seats.find(s => s.id === ME)!.bet).toBe(paid)
  expect(main(t, selected)).toEqual({
    says: { is: 'call', n: 10 },
    move: { k: 'call', c: [0, 0, 10] }
  })
  commit(t, main(t, selected))
  expect(t.hand!.did).toMatchObject({ k: 'call', c: [0, 0, 10] })
})

test('owe.call-one-press: a later raise and the largest wager use the total for the round', () => {
  const t = roundTwo()
  E.act(t, ME, { k: 'raise', to: 10 })
  E.act(t, current(t), { k: 'raise', to: 13 })
  while (current(t) !== ME) E.act(t, current(t), { k: 'call' })
  expect(main(t, [0, 0, 1])).toEqual({
    says: { is: 'call', n: 3 },
    move: { k: 'call', c: [0, 0, 3] }
  })
  const largest = right(t)
  expect(largest).toMatchObject({
    says: { is: 'raise', from: 13, to: 299 },
    move: { k: 'raise', to: 299 }
  })
  commit(t, largest)
  expect(t.hand!.did?.n).toBe(299)
})

test('bet.round1-limits: a capped opening, a black and the all-in shortcut stay unavailable', () => {
  const t = E.newTable()
  for (const id of ['a', 'b', 'c', 'd']) E.sit(t, id, id)
  E.deal(t, n => n - 1, 0, 'a')
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const id = current(t)
  const view = { ...E.view(t, id, () => true), me: id, deal: false }
  expect(largestWager(view, E.NONE)).toBeNull()
  expect(mainWager(view, [0, 0, 5])).toBeNull()
  expect(mainWager(view, [1, 0, 0])).toBeNull()
  expect(mainWager(view, [0, 0, 4])).toMatchObject({
    says: { is: 'bet', n: 4 }
  })
})

test('a partial red call keeps the chosen red and exchanges another red for the missing whites', () => {
  const t = owes(
    roundTwo([
      [7, 7, 1],
      [3, 8, 30],
      [3, 8, 28],
      [3, 9, 17]
    ]),
    15
  )
  const staged: E.Chips = [0, 1, 0]
  const quote = main(t, staged)
  if (!quote || !('change' in quote)) throw Error('expected change')
  expect(quote.change.give).toEqual([0, 1, 0])
  E.swap(t, ME, quote.change.k, quote.change.who)
  expect(main(t, staged)).toEqual({
    says: { is: 'call', n: 15 },
    move: { k: 'call', c: [0, 1, 5] }
  })
  commit(t, main(t, staged))
})

test('allin.chips-on-bet-spot: a short call after an earlier bet names the remaining payment and the table shows the total', () => {
  const t = roundTwo([
    [0, 0, 17],
    [8, 16, 21],
    [4, 8, 19],
    [4, 8, 19]
  ])
  E.act(t, ME, { k: 'raise', to: 2 })
  E.act(t, current(t), { k: 'raise', to: 28 })
  while (current(t) !== ME) E.act(t, current(t), { k: 'call' })
  const choice = main(t, [0, 0, 1])
  expect(choice).toEqual({
    says: { is: 'all in', n: 15 },
    move: { k: 'call', c: [0, 0, 15] }
  })
  commit(t, choice)
  expect(E.player(t, ME).chips).toBe(0)
  expect(t.hand!.did).toMatchObject({ k: 'call', allin: true, n: 17 })
})
