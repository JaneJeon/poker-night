import { expect, test } from '@playwright/test'
import { layoutFor } from '../src/app/layout/layout.ts'
import { aboveFinger } from '../src/app/state/grip.ts'
import { placeUnder } from '../src/app/layout/under.ts'
import { onSecondRound } from '../test/app/evening.ts'
import { hand } from './hand.ts'
import { kept, mine, openSolo, things, worthOf } from './solo.ts'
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
        placeUnder(before, p, true) === null &&
        placeUnder(after, p, true) === 'heap' &&
        placeUnder(after, { ...p, x: p.x + 1 }, true) === 'heap'
    )!
    expect(point).toBeDefined()
    const finger = ({ x, y }: { x: number; y: number }) => ({
      x,
      y: y + (touch ? aboveFinger(original.height) : 0)
    })
    const preview = page.locator('.buttons[data-preview="true"] button')
    const takeRed = async () => {
      const [top] = await mine(page, 'stacks', 'red')
      await grip.down({
        x: top.left + top.width / 2,
        y: top.top + top.height / 4
      })
      await grip.move(finger(point))
      await expect(page.locator('.thing[data-at="fingers"]')).toHaveAttribute(
        'data-id',
        top.id
      )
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
    await takeRed()
    await resize()
    const away = points.find(
      p =>
        placeUnder(after, p, true) === null &&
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

test(
  'cloth.carried-as-one: a rejected drop leaves the unsaid bet where it was',
  { tag: ['@laptop', '@finger'] },
  async ({ page }, info) => {
    const screen = { width: 402, height: 681 }
    await page.setViewportSize(screen)
    const game = onSecondRound()
    const errors = await openSolo(page, game)
    const finger = info.project.name === 'finger'
    const grip = await hand(page, finger)
    const layout = layoutFor(screen, people)
    const points = Array.from(
      { length: Math.floor((screen.height - 60) / 5) },
      (_, i) =>
        Array.from({ length: 70 }, (_, j) => ({ x: 30 + 5 * j, y: 30 + 5 * i }))
    ).flat()
    const away = points.find(p => placeUnder(layout, p, true) === null)!
    const stocks = points.find(
      p => placeUnder(layout, p, true) === 'stacks:me'
    )!
    expect(away).toBeDefined()
    expect(stocks).toBeDefined()
    const beneath = ({ x, y }: { x: number; y: number }) => ({
      x,
      y: y + (finger ? aboveFinger(screen.height) : 0)
    })
    for (const kind of ['red', 'white'] as const) {
      const [top] = await mine(page, 'stacks', kind)
      await grip.down({
        x: top.left + top.width / 2,
        y: top.top + top.height / 4
      })
      await grip.up()
      await settle(page)
    }
    const cloth = page.locator('.thing[data-at="cloth"]')
    await expect(cloth).toHaveCount(2)
    const original = (await things(page))
      .filter(t => t.at === 'cloth')
      .map(t => t.id)
      .sort()
    const pickCloth = async () => {
      const [top] = (await things(page))
        .filter(t => t.at === 'cloth')
        .sort((a, b) => b.z - a.z)
      await grip.down({
        x: top.left + top.width / 2,
        y: top.top + top.height / 4
      })
      await grip.move(beneath(away))
      await expect(page.locator('.thing[data-at="fingers"]')).toHaveCount(2)
    }
    const restored = async () => {
      await settle(page)
      await expect(cloth).toHaveCount(2)
      expect(
        (await things(page))
          .filter(t => t.at === 'cloth')
          .map(t => t.id)
          .sort()
      ).toEqual(original)
      expect(await kept(page)).toEqual(game)
    }
    await pickCloth()
    await grip.up()
    await restored()
    if ('cancel' in grip && grip.cancel) {
      await pickCloth()
      await grip.cancel()
      await restored()
    }
    await pickCloth()
    await grip.move(beneath(stocks))
    await grip.up()
    await settle(page)
    await expect(cloth).toHaveCount(0)
    expect(await kept(page)).toEqual(game)
    expect(errors).toEqual([])
  }
)
