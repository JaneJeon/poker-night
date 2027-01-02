import { expect, test, type Page } from '@playwright/test'
import { starts, watchSound } from './audio.ts'
import { hand, middle } from './hand.ts'
import { hiddenTable, openHiddenSolo, openRoom, peel } from './sound-table.ts'
import { kept } from './solo.ts'

async function atTable(page: Page, solo: boolean) {
  const room = solo
    ? null
    : await (async () => {
        await watchSound(page)
        return openRoom(page, hiddenTable())
      })()
  const at = solo
    ? await openHiddenSolo(page)
    : await middle(page.locator('.me button.touch'))
  const buttons = page.locator(solo ? '.buttons button' : '.bar button')
  const moment = async () =>
    solo ? (await kept(page)).hand!.n : room!.t.hand!.n
  const bends = () =>
    solo
      ? peel(page)
      : page
          .locator('.me .sec li')
          .evaluateAll(cards =>
            cards.map(
              card =>
                Number((card as HTMLElement).style.getPropertyValue('--p')) ||
                (card.classList.contains('up') ? 1 : 0)
            )
          )
  const words = () => buttons.allTextContents()
  await expect(buttons.first()).toBeEnabled()
  // Unsaid chips already chosen must still be there after looking elsewhere.
  await page.keyboard.press('ArrowUp')
  const chosen = page.locator(':is(.buttons,.bar) [data-side=middle] button')
  await expect(chosen).toContainText('Bet 1')
  await expect(chosen).toBeEnabled()
  await expect(buttons.last()).toContainText('Max bet 4')
  await page.waitForTimeout(500)
  const before = { moment: await moment(), words: await words() }
  return { at, buttons, moment, bends, words, before }
}

async function hide(page: Page, event: 'visibility' | 'pagehide') {
  await page.evaluate(event => {
    if (event === 'pagehide') {
      window.dispatchEvent(
        new PageTransitionEvent('pagehide', { persisted: true })
      )
      return
    }
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      value: true
    })
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden'
    })
    document.dispatchEvent(new Event('visibilitychange'))
  }, event)
}
async function restore(page: Page, event: 'visibility' | 'pagehide') {
  await page.evaluate(event => {
    if (event === 'pagehide') {
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: true })
      )
      return
    }
    Reflect.deleteProperty(document, 'hidden')
    Reflect.deleteProperty(document, 'visibilityState')
    document.dispatchEvent(new Event('visibilitychange'))
  }, event)
}

for (const client of ['room', 'single player'] as const) {
  for (const event of ['visibility', 'pagehide'] as const) {
    test(`peek.puts-down-when-hidden: ${client} ${event} interrupts a held peek without losing choices @laptop @finger`, async ({
      page
    }, info) => {
      const solo = client === 'single player'
      const { at, buttons, moment, bends, words, before } = await atTable(
        page,
        solo
      )
      const realTouch = info.project.name === 'finger'
      const pointer = await hand(page, realTouch)
      const first = await starts(page)
      await pointer.down(at)
      await pointer.move({ x: at.x, y: at.y - 30 })
      await expect.poll(async () => (await bends())[0]).toBeGreaterThan(0.08)
      await expect(buttons.first()).toBeDisabled()
      await expect.poll(() => starts(page)).toBe(first + 1)
      const heldSound = await starts(page)
      await hide(page, event)
      await page.waitForTimeout(120)
      await restore(page, event)
      await expect.poll(bends).toEqual([0, 0])
      await expect(buttons.first()).toBeEnabled()
      expect(await words()).toEqual(before.words)
      expect(await moment()).toBe(before.moment)
      expect(await starts(page)).toBe(heldSound)
      // The old pointer's release does not start another gesture or replay it.
      await pointer.up()
      await page.waitForTimeout(350)
      expect(await bends()).toEqual([0, 0])
      expect(await starts(page)).toBe(heldSound)
      // A fresh tap works. Looking away during this latched peek settles it too.
      if (realTouch) await page.touchscreen.tap(at.x, at.y)
      else await page.mouse.click(at.x, at.y)
      await expect.poll(bends).toEqual([1, 1])
      await expect.poll(() => starts(page)).toBe(heldSound + 1)
      await hide(page, event)
      await restore(page, event)
      await expect.poll(bends).toEqual([0, 0])
      await expect(buttons.first()).toBeEnabled()
      expect(await words()).toEqual(before.words)
      expect(await moment()).toBe(before.moment)
      expect(await starts(page)).toBe(heldSound + 1)
    })
  }
  test(`peek.choices-stay: ${client} puts a cancelled finger grip down and keeps the wager @finger`, async ({
    page
  }) => {
    const solo = client === 'single player'
    const { at, buttons, moment, bends, words, before } = await atTable(
      page,
      solo
    )
    const pointer = await hand(page, true)
    if (!pointer.cancel)
      throw new Error('The finger project must support touch cancellation')
    const initial = await starts(page)
    await pointer.down(at)
    await pointer.move({ x: at.x, y: at.y - 30 })
    await expect.poll(async () => (await bends())[0]).toBeGreaterThan(0.08)
    await expect(buttons.first()).toBeDisabled()
    await expect.poll(() => starts(page)).toBe(initial + 1)
    await pointer.cancel()
    await expect.poll(bends).toEqual([0, 0])
    await expect(buttons.first()).toBeEnabled()
    await expect.poll(() => starts(page)).toBe(initial + 2)
    expect(await words()).toEqual(before.words)
    expect(await moment()).toBe(before.moment)
    await page.touchscreen.tap(at.x, at.y)
    await expect.poll(bends).toEqual([1, 1])
    await expect.poll(() => starts(page)).toBe(initial + 3)
  })
}
