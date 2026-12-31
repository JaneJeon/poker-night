// A fresh desktop table has fixed places even before the cards arrive.
import { expect, test } from '@playwright/test'
import { button, openSolo, things, untilYouAreAsked, worthOf } from './solo.ts'
import { settle } from './table.ts'

test(
  'the first Deal has a centered across seat and a cue by the full deck',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }, info) => {
    const errors = await openSolo(page)
    await untilYouAreAsked(page)
    const { width, height } = page.viewportSize()!
    await expect(button(page, 'Deal')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const initial = await things(page)
    const stacks = initial.filter(t => t.at === 'stacks')
    const deck = initial.filter(t => t.at === 'deck')
    expect(worthOf(stacks)).toBe(1200)
    expect(deck).toHaveLength(52)
    expect(
      initial.filter(t =>
        ['heap', 'bet', 'cloth', 'open', 'hidden', 'hand'].includes(t.at)
      )
    ).toEqual([])
    const across = (await page.locator('[data-for="name ~1"]').boundingBox())!
    expect(Math.abs(across.x + across.width / 2 - width / 2)).toBeLessThan(2)
    const topStacks = stacks.filter(t => t.top < height * 0.16)
    expect(worthOf(topStacks)).toBe(300)
    const topCount = (await page.locator('[data-for="has ~1"]').boundingBox())!
    const topLeft = Math.min(...topStacks.map(t => t.left))
    expect(
      Math.abs((topLeft + topCount.x + topCount.width) / 2 - width / 2)
    ).toBeLessThan(20)
    const cue = page.locator('[data-for="name me"]')
    await expect(cue).toHaveText('You deal')
    const word = (await cue.boundingBox())!
    const deckTop = Math.min(...deck.map(t => t.top))
    const deckLeft = Math.min(...deck.map(t => t.left))
    const deckRight = Math.max(...deck.map(t => t.left + t.width))
    expect(
      Math.abs(word.x + word.width / 2 - (deckLeft + deckRight) / 2)
    ).toBeLessThan(20)
    expect(deckTop - word.y - word.height).toBeGreaterThanOrEqual(0)
    expect(deckTop - word.y - word.height).toBeLessThan(deck[0].width / 2)
    await page.screenshot({ path: info.outputPath('before-first-deal.png') })
    await button(page, 'Deal').click()
    await untilYouAreAsked(page)
    await expect(cue).toHaveText('Pick two')
    await settle(page)
    const after = await things(page)
    expect(worthOf(after.filter(t => t.at === 'stacks'))).toBe(1196)
    for (const chip of after.filter(t => t.at === 'stacks')) {
      const before = stacks.find(t => t.id === chip.id)!
      expect(before).toBeDefined()
      expect(Math.abs(chip.left - before.left)).toBeLessThan(1)
      expect(Math.abs(chip.top - before.top)).toBeLessThan(1)
    }
    const acrossAfter = (await page
      .locator('[data-for="name ~1"]')
      .boundingBox())!
    expect(
      Math.abs(acrossAfter.x + acrossAfter.width / 2 - width / 2)
    ).toBeLessThan(2)
    expect(after.filter(t => t.at === 'heap')).toHaveLength(4)
    await page.screenshot({ path: info.outputPath('after-first-deal.png') })
    expect(errors).toEqual([])
  }
)
