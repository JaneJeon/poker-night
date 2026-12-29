import { expect, test } from 'vitest'
import { act } from '../../src/engine.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { outlines, type Outline } from '../../src/app/signs/outlines.ts'
import type { Said } from '../../src/app/things/said.ts'
import type { Things } from '../../src/app/things/thing.ts'
import { ME, roundTwo, stage } from './betting.ts'

function remaining(view: Said, things: Things) {
  const outline = outlines(view, things).find(
    (o): o is Extract<Outline, { of: 'chips' }> =>
      o.of === 'chips' && o.place === `bet:${ME}`
  )
  return outline?.chips ?? [0, 0, 0]
}
const main = (table: Said, things: Things) =>
  buttons({ table, things, quiet: false })[1]

test('owe.outline-is-exact: ten whites fund a ten call even when a red was originally offered', () => {
  const { view, things, table } = roundTwo(12)
  expect(view.options?.call).toBe(10)
  expect(remaining(view, things)).toEqual([0, 1, 0])
  const laid = stage(things, 'white', 10)
  expect(remaining(view, laid)).toEqual([0, 0, 0])
  const button = main(view, laid)
  expect(button).toMatchObject({
    is: 'call',
    n: 10,
    says: { move: { k: 'call', c: [0, 0, 10] } }
  })
  if (button.says.t !== 'act') throw Error('The button must say a call')
  act(table, ME, button.says.move)
  expect(table.hand!.seats.find(s => s.id === ME)!.bet).toBe(12)
})

test('owe.outline-is-exact: the call and the outline share the remaining legal denominations', () => {
  const { view, things } = roundTwo(13)
  expect(view.options?.call).toBe(11)
  const whites = stage(things, 'white', 2)
  expect(remaining(view, whites)).toEqual([0, 0, 9])
  expect(main(view, whites)).toMatchObject({
    is: 'call',
    n: 11,
    says: { move: { k: 'call', c: [0, 0, 11] } }
  })
  const mixed = stage(stage(things, 'red', 1), 'white', 1)
  expect(remaining(view, mixed)).toEqual([0, 0, 0])
  expect(main(view, mixed)).toMatchObject({
    is: 'call',
    n: 11,
    says: { move: { k: 'call', c: [0, 1, 1] } }
  })
  const raise = stage(mixed, 'white', 1)
  expect(remaining(view, raise)).toEqual([0, 0, 0])
  expect(main(view, raise)).toMatchObject({ is: 'raise', n: 14 })
})
