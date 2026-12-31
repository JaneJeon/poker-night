import { expect, test } from '@playwright/test'
import { layoutFor } from '../src/app/layout/layout.ts'
import { placeUnder } from '../src/app/layout/under.ts'
import { onSecondRound } from '../test/app/evening.ts'
import { hand } from './hand.ts'
import { kept, mine, openSolo, worthOf } from './solo.ts'
import { settle } from './table.ts'

const people = ['me', '~0', '~1', '~2']

test(
  'chip.keeps-entered-offer: a resized table cannot bet for the person carrying a chip',
  { tag: ['@laptop', '@finger'] },
  async ({ page }, info) => {
    const original = { width: 402, height: 681 }
    const smaller = { width: 402, height: 611 }
    await page.setViewportSize(original)
    const game = onSecondRound()
    const errors = await openSolo(page, game)
    const touch = info.project.name === 'finger'
    const grip = await hand(page, touch)
    const before = layoutFor(original, people)
    const after = layoutFor(smaller, people)
    const points = Array.from({ length: 98 }, (_, i) =>
      Array.from({ length: 70 }, (_, j) => ({ x: 30 + 5 * j, y: 30 + 5 * i }))
    ).flat()
    const point = points.find(
      p =>
        placeUnder(before, p) === null &&
        placeUnder(after, p) === 'heap' &&
        placeUnder(after, { ...p, x: p.x + 1 }) === 'heap'
    )!
    expect(point).toBeDefined()
    const finger = ({ x, y }: { x: number; y: number }) => ({
      x,
      y: y + (touch ? 54 : 0)
    })
    const preview = page.locator('.buttons[data-preview="true"] button')
    const takeRed = async () => {
      const [top] = await mine(page, 'stacks', 'red')
      await grip.down({
        x: top.left + top.width / 2,
        y: top.top + top.height / 4
      })
      await grip.move(finger(point))
      await expect(page.locator('.thing[data-at="fingers"]')).toHaveCount(1)
      await expect(preview).toHaveCount(0)
    }
    const resize = async () => {
      await page.setViewportSize(smaller)
      await expect(page.locator('main.cloth')).toHaveCSS(
        'height',
        `${smaller.height}px`
      )
      await expect(preview).toHaveCount(0)
    }
    await takeRed()
    await resize()
    await grip.move(finger({ ...point, x: point.x + 1 }))
    await expect(preview).toHaveCount(0)
    await grip.up()
    await settle(page)
    expect(await kept(page)).toEqual(game)
    expect(worthOf(await mine(page, 'stacks', 'red'))).toBe(80)
    expect(errors).toEqual([])

    await page.setViewportSize(original)
    await expect(page.locator('main.cloth')).toHaveCSS(
      'height',
      `${original.height}px`
    )
    await settle(page)
    await takeRed()
    await resize()
    const away = points.find(
      p =>
        placeUnder(after, p) === null &&
        Math.hypot(p.x - point.x, p.y - point.y) > 60
    )!
    await grip.move(finger(away))
    await grip.move(finger(point))
    await expect(preview).toContainText(/Bet\s*10/)
    await grip.up()
    const paid = async () =>
      (await kept(page)).hand!.seats.find(s => s.id === 'me')!.bet
    await expect.poll(paid).toBe(10)
    expect(errors).toEqual([])
  }
)
