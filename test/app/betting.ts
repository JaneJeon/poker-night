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
  E.act(table, current(), { k: 'raise', to: raiseTo, c: [0, 1, raiseTo - 10] })
  while (current() !== ME) E.act(table, current(), { k: 'call' })
  const view = saidTo(ME, table)
  return { table, view, things: settle(unpacked(), view, 'look').things }
}
export function stage(things: Things, kind: Kind, n: number): Things {
  const chips = chipsIn(things, `stacks:${ME}`, kind)
    .sort((a, b) => b.spot - a.spot)
    .slice(0, n)
  return layOut(take(things, chips), ME)
}
