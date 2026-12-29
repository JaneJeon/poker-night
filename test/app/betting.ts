import * as E from '../../src/engine.ts'
import { dice, saidTo } from '../../src/app/situations/evening.ts'
import { settle } from '../../src/app/things/settle.ts'
import {
  chipsIn,
  unpacked,
  type Kind,
  type Things
} from '../../src/app/things/thing.ts'
import { layOut, take } from '../../src/app/things/hand.ts'

export const ME = 'p0'
export function roundTwo(raiseTo: number) {
  const table = E.newTable()
  for (let i = 0; i < 4; i++) E.sit(table, `p${i}`, `Player ${i + 1}`)
  E.deal(table, dice(17), 0, ME)
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  const current = () => table.hand!.seats[table.hand!.turn].id
  while (!table.hand!.due) E.act(table, current(), { k: 'check' })
  E.nextCard(table)
  while (current() !== ME) E.act(table, current(), { k: 'check' })
  E.act(table, ME, { k: 'raise', to: 2, c: [0, 0, 2] })
  const raising = current()
  E.act(table, raising, {
    k: 'raise',
    to: raiseTo,
    c: E.exact(E.player(table, raising).has, raiseTo)!
  })
  while (current() !== ME) E.act(table, current(), { k: 'call' })
  const view = saidTo(ME, table)
  return { table, view, things: settle(unpacked(), view, 'look').things }
}
export function stage(things: Things, kind: Kind, n: number): Things {
  const chips = chipsIn(things, `stacks:${ME}`, kind)
    .sort((a, b) => b.spot - a.spot)
    .slice(0, n)
  return layOut(take(things, chips))
}

/** An exchange with the heap can be offered just before your turn starts. */
export function exchangeBeforeTurn() {
  const table = E.newTable()
  for (let i = 0; i < 4; i++) E.sit(table, `p${i}`, `Player ${i + 1}`)
  E.deal(table, dice(17), 0, ME)
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  const current = () => table.hand!.seats[table.hand!.turn].id
  const checkOrCall = () =>
    E.act(
      table,
      current(),
      E.options(table, current())!.check ? { k: 'check' } : { k: 'call' }
    )
  E.act(table, current(), { k: 'raise', to: 4, c: [0, 0, 4] })
  while (!table.hand!.due) checkOrCall()
  E.nextCard(table)
  if (current() === ME) {
    E.act(table, ME, { k: 'check' })
    E.act(table, current(), { k: 'raise', to: 1, c: [0, 0, 1] })
  }
  const nextIsMe = () => {
    const hand = table.hand!
    return hand.seats[(hand.turn + 1) % hand.seats.length].id === ME
  }
  while (!nextIsMe()) checkOrCall()
  return { table, view: () => saidTo(ME, table), advance: checkOrCall }
}
