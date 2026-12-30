import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle, type Point } from './hand.ts'
import { middleOf, mine, openSolo, things } from './solo.ts'
import { settle } from './table.ts'

function choosing() {
  const table = E.newTable()
  for (const [id, name] of [
    ['me', '~me'],
    ['~0', '~1'],
    ['~1', '~2'],
    ['~2', '~3']
  ])
    E.sit(table, id, name)
  E.deal(table, n => n - 1, 0, 'me')
  return table
}

test(
  'pick.spot-answers: a solo card follows the hand and lands only in a free spot',
  { tag: ['@laptop', '@finger'] },
  async ({ page, isMobile }) => {
    test.setTimeout(60_000)
    const errors = await openSolo(page, choosing())
    const initial = await mine(page, 'hand', 'card')
    expect(initial).toHaveLength(4)
    const ids = initial.map(card => card.id)
    const cards = () =>
      things(page).then(all => all.filter(c => ids.includes(c.id)))
    const pointer = await hand(page, isMobile)
    const outlines = page.locator('.card-outline')
    const over = outlines.and(page.locator('[data-over=true]'))
    await expect(outlines).toHaveCount(2)
    const left = await middle(outlines.first())
    const right = await middle(outlines.last())

    const drag = async (id: string, path: Point[], target: Point | null) => {
      const before = await cards()
      const card = before.find(c => c.id === id)!
      const from = middleOf(card)
      await pointer.down(from)
      for (const at of path) {
        await pointer.move(at)
        await expect
          .poll(async () => {
            const during = await cards()
            const carried = during.find(c => c.id === id)!
            return Math.hypot(
              middleOf(carried).x - at.x,
              middleOf(carried).y - at.y
            )
          })
          .toBeLessThan(2)
        expect((await cards()).filter(c => c.id !== id)).toEqual(
          before.filter(c => c.id !== id)
        )
      }
      if (target) {
        await expect(over).toHaveCount(1)
        expect(await middle(over)).toEqual(target)
      } else await expect(over).toHaveCount(0)
      await pointer.up()
      await settle(page)
      const after = await cards()
      expect(after.filter(c => c.id !== id)).toEqual(
        before.filter(c => c.id !== id)
      )
      const landed = after.find(c => c.id === id)!
      if (target) {
        expect(landed.at).toBe('spots')
        expect(
          Math.hypot(
            middleOf(landed).x - target.x,
            middleOf(landed).y - target.y
          )
        ).toBeLessThan(0.5)
      } else {
        expect(landed.at).toBe('hand')
        expect(middleOf(landed)).toEqual(
          middleOf(initial.find(c => c.id === id)!)
        )
      }
    }

    const first = initial[0]
    const second = initial[1]
    const third = initial[2]
    await drag(
      first.id,
      [{ x: middleOf(first).x - 30, y: middleOf(first).y }, right],
      right
    )
    await expect(outlines).toHaveCount(1)
    expect(await middle(outlines)).toEqual(left)
    // On a phone the spots overlap. The filled spot must not redirect the
    // carried card to its free neighbour.
    await drag(third.id, [right], null)
    await expect(outlines).toHaveCount(1)
    await drag(second.id, [left], left)
    await expect(outlines).toHaveCount(0)
    await drag(third.id, [right], null)
    await drag(first.id, [{ x: 15, y: right.y }, right], right)
    await drag(first.id, [{ x: 15, y: right.y }], null)
    await expect(outlines).toHaveCount(1)
    expect(await middle(outlines)).toEqual(right)
    expect(errors).toEqual([])
  }
)
