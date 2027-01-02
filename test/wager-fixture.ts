import * as E from '../src/engine.ts'

export const ME = 'me'
export const PEOPLE = [ME, '~0', '~1', '~2']
export const COVERING: E.Chips[] = [
  [8, 16, 21],
  [0, 0, 17],
  [4, 8, 19],
  [4, 8, 19]
]

export const current = (table: E.Table) =>
  table.hand!.seats[table.hand!.turn].id
export const check = (table: E.Table) =>
  E.act(table, current(table), { k: 'check' })

// All four seats are occupied. Whoever ran out of chips pays no ante.
export function roundOne(count: number, who = ME) {
  const t = E.newTable()
  for (const [i, id] of PEOPLE.entries()) E.sit(t, id, `Player ${i + 1}`)
  const other = t.players[1]
  for (const p of t.players.slice(count)) {
    other.has = E.plus(other.has, p.has)
    other.chips = E.worth(other.has)
    p.has = E.NONE
    p.chips = 0
  }
  E.deal(t, n => n - 1, 0, ME)
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  while (current(t) !== who) check(t)
  return t
}

// A normal deal with four antes, then redistribute the same set of physical chips.
export function roundTwo(mixes: E.Chips[] = COVERING) {
  const t = E.newTable()
  for (const [i, id] of PEOPLE.entries()) E.sit(t, id, `Player ${i + 1}`)
  E.deal(t, n => n - 1, 0, ME)
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  while (!t.hand!.due) check(t)
  E.nextCard(t)
  while (current(t) !== ME) check(t)
  const total = E.total(t)
  t.players.forEach((p, i) => {
    p.has = [...mixes[i]]
    p.chips = E.worth(p.has)
  })
  if (E.total(t).join() !== total.join())
    throw Error('Redistribution must keep the same chips')
  return t
}

export function owes(t: E.Table, n: number) {
  check(t)
  E.act(t, current(t), { k: 'raise', to: n })
  while (current(t) !== ME) E.act(t, current(t), { k: 'call' })
  return t
}

/** Three players. You opened for 3, your two opponents raised to 6 and 12. */
export function raisedToTwelve() {
  const t = roundOne(3)
  for (const to of [3, 6, 12]) E.act(t, current(t), { k: 'raise', to })
  return t
}
