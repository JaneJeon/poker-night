import { choose } from '../src/bot.ts'
import * as E from '../src/engine.ts'
import { dice } from '../test/app/evening.ts'

/** A real finished hand, including one squared pile of four folded cards. */
export function finishedForReturn(seed: number) {
  const table = E.newTable()
  for (const [id, name] of [
    ['me', '~me'],
    ['~0', '~1'],
    ['~1', '~2'],
    ['~2', '~3']
  ])
    E.sit(table, id, name)
  E.deal(table, dice(seed), 0, 'me')
  E.skip(table, '~0')
  for (const seat of table.hand!.seats)
    if (!seat.folded) E.pick(table, seat.id, choose(seat.down))
  while (!table.hand!.over) {
    if (table.hand!.due) E.nextCard(table)
    else E.act(table, table.hand!.seats[table.hand!.turn].id, { k: 'check' })
  }
  return table
}
