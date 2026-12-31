import { expect, test, type Page } from '@playwright/test'
import { hand } from './hand.ts'
import { button, kept, middleOf, openSolo, things } from './solo.ts'
import { settle } from './table.ts'

const readCard = async (page: Page, id: string) =>
  (await things(page)).find(t => t.id === id)!

test(
  'deal.by-pulling: bringing the loose card back to the deck deals nothing',
  { tag: ['@laptop', '@firefox', '@finger'] },
  async ({ page, isMobile }) => {
    const errors = await openSolo(page)
    const held = await hand(page, isMobile)
    const before = await kept(page)
    const deck = (await things(page))
      .filter(t => t.at === 'deck')
      .sort((a, b) => b.z - a.z)
    const [top, next] = deck
    const at = { x: top.left + top.width * 0.1, y: middleOf(top).y }
    const away = { x: at.x - 120, y: at.y - 60 }
    const almost = {
      x: at.x - top.width * 0.1 - 16,
      y: at.y
    }
    const position = async (x: number, y: number) => {
      const now = await readCard(page, top.id)
      return Math.hypot(now.left - x, now.top - y)
    }
    const pull = async () => {
      await held.down(at)
      await held.move(away)
      await expect
        .poll(() => position(top.left - 120, top.top - 60))
        .toBeLessThan(2)
      expect(await readCard(page, next.id)).toEqual(next)
    }
    const stillUndealt = async () => {
      await settle(page)
      expect(await kept(page)).toEqual(before)
      expect(await page.locator('[data-at="deck"]').count()).toBe(52)
      expect(await page.locator('[data-at="heap"]').count()).toBe(0)
      expect(await position(top.left, top.top)).toBeLessThan(2)
      await expect(button(page, 'Deal')).toBeEnabled()
    }

    // Once carried, the exact same card can come back to where it lay.
    await pull()
    await held.move(at)
    await expect.poll(() => position(top.left, top.top)).toBeLessThan(2)
    await held.up()
    await stillUndealt()

    // The point you picked it up by is clear of the deck while the card is over it.
    await pull()
    await held.move(almost)
    await expect
      .poll(() => position(top.left + almost.x - at.x, top.top))
      .toBeLessThan(2)
    await held.up()
    await stillUndealt()

    expect(!!held.cancel).toBe(isMobile)
    if (held.cancel) {
      await pull()
      await held.cancel()
      await stillUndealt()
    }

    // One deliberate pull leaves everyone's ante in the heap and four cards with each player.
    await pull()
    await held.up()
    await expect
      .poll(async () => (await kept(page)).players.map(p => p.chips))
      .toEqual([299, 299, 299, 299])
    await settle(page)
    await expect(page.locator('[data-at="deck"]')).toHaveCount(36)
    await expect(page.locator('[data-at="heap"]')).toHaveCount(4)
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
    expect(errors).toEqual([])
  }
)

test(
  'deal.by-pulling: a tap deals those same four hands',
  { tag: ['@laptop', '@finger'] },
  async ({ page, isMobile }) => {
    const errors = await openSolo(page)
    const [top] = (await things(page))
      .filter(t => t.at === 'deck')
      .sort((a, b) => b.z - a.z)
    const held = await hand(page, isMobile)
    await held.down(middleOf(top))
    await held.up()
    await expect
      .poll(async () => (await kept(page)).players.map(p => p.chips))
      .toEqual([299, 299, 299, 299])
    await settle(page)
    await expect(page.locator('[data-at="deck"]')).toHaveCount(36)
    expect(errors).toEqual([])
  }
)

test(
  'deal.one-press: pressing Space deals once',
  { tag: '@laptop' },
  async ({ page }) => {
    const errors = await openSolo(page)
    await expect(button(page, 'Deal')).toBeEnabled()
    await page.keyboard.press('Space')
    await expect
      .poll(async () => (await kept(page)).players.map(p => p.chips))
      .toEqual([299, 299, 299, 299])
    await settle(page)
    await expect(page.locator('[data-at="deck"]')).toHaveCount(36)
    expect(errors).toEqual([])
  }
)
