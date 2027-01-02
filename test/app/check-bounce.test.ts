import { expect, it } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { acted } from '../../src/app/pace/same-hand.ts'
import { heard } from '../../src/app/sound/heard.ts'
import { checked } from '../../src/app/state/checked.ts'
import { EMPTY } from '../../src/app/state/state.ts'
import { saidTo } from './evening.ts'

it('check.things-bounce: one paced check sounds on the two landings, not on reconstruction', () => {
  const game = E.newTable()
  for (const id of ['me', 'other']) E.sit(game, id, id)
  E.deal(game, () => 0)
  for (const seat of game.hand!.seats)
    E.pick(game, seat.id, seat.down.slice(0, 2))
  E.nextCard(game)
  const id = game.hand!.seats[game.hand!.turn].id
  const before = saidTo('me', game)
  E.act(game, id, { k: 'check' })
  const after = saidTo('me', game)
  const step = acted(before, after.hand!.did!)[0]
  const was = { ...EMPTY, table: before }
  const now = {
    ...was,
    table: step.table,
    quiet: true,
    soundAct: 'say' as const
  }
  expect(checked(was, now)).toEqual([id])
  const layout = layoutFor({ width: 1470, height: 800 }, ['me', 'other'])
  const sounds = heard(was, now, layout, () => 0.5)
  expect(sounds).toHaveLength(1)
  expect(sounds[0].knocks.map(k => k.at)).toEqual([210, 210, 430, 430])
  expect(checked(now, now)).toEqual([])
  expect(checked(was, { ...now, soundEpoch: 1 })).toEqual([])
  expect(checked(was, { ...now, quiet: false })).toEqual([])
  expect(checked(was, { ...now, soundAct: 'look' })).toEqual([])
})
