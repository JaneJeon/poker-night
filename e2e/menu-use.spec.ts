// A menu must fit the space that belongs to it, even after the table moves.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { moments } from './moments.ts'
import { yourTurn } from './solo.ts'

const bounds = async (target: Locator) => (await target.boundingBox())!
const view = moments.find(m => m.name === 'Your turn, 4 to call')!.view

async function room(page: Page, lang: string) {
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(text => {
      if (String(text).includes('"hi"')) ws.send('{"hi":1}')
    })
    ws.send(JSON.stringify({ ...(view as object), needed: true }))
  })
  await page.goto('/t/dev?lang=' + lang)
}

for (const language of ['en', 'ko']) {
  test(
    'corner.never-covers-you: the room sheet fits before and after turning the phone in ' +
      language,
    { tag: ['@phone', '@finger'] },
    async ({ page }) => {
      await room(page, language)
      const opener = page.locator('.strip .icon-button')
      await opener.click()
      const sheet = page.getByRole('dialog')
      const rows = sheet.locator('tbody tr')
      await expect(rows).toHaveCount(4)
      for (const [width, height] of [
        [402, 681],
        [745, 393],
        [320, 568],
        [390, 844]
      ]) {
        await page.setViewportSize({ width, height })
        await expect
          .poll(async () => {
            const me = await bounds(page.locator('.me'))
            const menu = await bounds(sheet)
            const trigger = await bounds(opener)
            const close = await bounds(sheet.locator('header .icon-button'))
            return (
              menu.x >= 0 &&
              menu.y >= 0 &&
              menu.x + menu.width <= width + 1 &&
              menu.y + menu.height <= height + 1 &&
              (menu.x + menu.width <= me.x + 1 ||
                menu.y + menu.height <= me.y + 1) &&
              Math.abs(trigger.x - close.x) <= 1 &&
              Math.abs(trigger.y - close.y) <= 1
            )
          })
          .toBe(true)
        const header = sheet.getByRole('columnheader').last()
        const first = rows.first()
        await expect(first).toBeInViewport({ ratio: 0.97 })
        await expect(header).toBeInViewport({ ratio: 0.97 })
        await expect(sheet.locator('footer button').last()).toBeInViewport({
          ratio: 0.97
        })
        expect(
          await sheet.evaluate(e => e.scrollWidth - e.clientWidth)
        ).toBeLessThanOrEqual(1)
        if (width >= 390)
          await expect(rows.last()).toBeInViewport({ ratio: 0.95 })
        const controls = sheet.locator('.menu-options button.menu-row').last()
        const lang = await bounds(sheet.getByRole('radiogroup'))
        const handRanks = await bounds(controls)
        expect(handRanks.y + handRanks.height).toBeLessThanOrEqual(lang.y)
      }
    }
  )
}

test(
  'corner.solo: cancelling a restart keeps the same hand, a fresh start clears it',
  { tag: ['@phone', '@laptop', '@firefox', '@finger'] },
  async ({ page }) => {
    await page.addInitScript(
      s => localStorage.setItem('react-solo', s),
      JSON.stringify({ table: yourTurn(), wants: null })
    )
    await page.goto('/solo?lang=en')
    const check = page.getByRole('button', { name: 'Check', exact: true })
    await expect(check).toBeEnabled()
    const before = await page.evaluate(() => localStorage.getItem('react-solo'))
    await page.getByRole('button', { name: 'Menu' }).click()
    const sheet = page.getByRole('dialog')
    const restart = sheet.getByRole('button', {
      name: 'Start over',
      exact: true
    })
    await restart.click()
    await expect(
      sheet.getByRole('heading', { name: 'Start over with 300 each?' })
    ).toBeVisible()
    const cancel = sheet.getByRole('button', { name: 'Cancel' })
    await expect(cancel).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(restart).toBeFocused()
    expect(await page.evaluate(() => localStorage.getItem('react-solo'))).toBe(
      before
    )
    await expect(check).toBeEnabled()
    await restart.click()
    await restart.click()
    await expect(sheet).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Deal', exact: true })
    ).toBeEnabled()
    const saved = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('react-solo')!) as {
          table: { hand: unknown; players: { chips: number }[] }
        }
    )
    expect(saved.table.hand).toBeNull()
    expect(saved.table.players.map(p => p.chips)).toEqual([300, 300, 300, 300])
  }
)

test(
  'corner.scores-and-actions: keyboard focus returns from the rankings without making a bet',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    await room(page, 'en')
    const open = page.getByRole('button', { name: 'Menu' })
    await open.focus()
    await page.keyboard.press('Enter')
    const sheet = page.getByRole('dialog')
    const ranks = sheet.getByRole('button', { name: 'Hand Rankings' })
    await ranks.focus()
    await page.keyboard.press('Enter')
    const back = sheet.getByRole('button', { name: 'Back' })
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(ranks).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
    await expect(page.getByRole('button', { name: 'Call 4' })).toBeEnabled()
  }
)
