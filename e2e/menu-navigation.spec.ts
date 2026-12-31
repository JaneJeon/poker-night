// Leaving and returning through the browser while a single-player game stays saved.
import { expect, test } from '@playwright/test'
import { kept, yourTurn } from './solo.ts'

const BROWSERS = ['@phone', '@firefox', '@finger']

for (const entry of ['title', 'direct']) {
  test(
    `leave.goes-to-title: Leave in one press keeps the game (${entry})`,
    { tag: BROWSERS },
    async ({ page }) => {
      const previous = '/?lang=en&as=leave&previous=1'
      const table = yourTurn()
      await page.goto(previous)
      await page.evaluate(table => {
        localStorage.setItem(
          'react-sololeave',
          JSON.stringify({ table, wants: null })
        )
      }, table)
      const start = page.getByRole('button', { name: 'Single player' })
      const menu = page.getByRole('dialog', { name: 'Menu' })
      const lines = page.getByRole('button', { name: 'Menu' })
      if (entry === 'title') await start.click()
      else await page.goto('/solo?lang=en&as=leave')
      await expect(lines).toBeVisible()
      await lines.click()
      await expect(menu).toBeVisible()
      await menu.getByRole('button', { name: 'Leave', exact: true }).click()
      await expect(start).toBeVisible()
      await expect(page).toHaveURL(
        entry === 'title' ? previous : '/?lang=en&as=leave'
      )
      if (entry === 'direct') {
        await page.goBack()
        await expect(page).toHaveURL('/solo?lang=en&as=leave')
        await expect(lines).toBeVisible()
        await expect(menu).toHaveCount(0)
        await page.goBack()
        await expect(page).toHaveURL(previous)
      }
      await start.click()
      await expect(lines).toBeVisible()
      expect(await kept(page)).toEqual(table)
    }
  )
}

for (const action of ['Close', 'Leave']) {
  test(
    `corner.follows-history: ${action} handles extra corner entries from older builds`,
    { tag: BROWSERS },
    async ({ page }) => {
      await page.goto('/?lang=en')
      const start = page.getByRole('button', { name: 'Single player' })
      await start.click()
      await page.getByRole('button', { name: 'Menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await expect(menu).toBeVisible()
      // Older versions could add another corner entry after reload or Forward.
      await page.evaluate(() => history.pushState(history.state, ''))
      await page.reload()
      await expect(menu).toBeVisible()
      await menu.getByRole('button', { name: action, exact: true }).click()
      if (action === 'Close') {
        await expect(menu).toHaveCount(0)
        await expect(page).toHaveURL('/solo?lang=en')
        await page.goBack()
      }
      await expect(start).toBeVisible()
      await expect(page).toHaveURL('/?lang=en')
    }
  )
}

test(
  'leave.goes-to-title: a link to single player preserves the previous site',
  { tag: BROWSERS },
  async ({ page, baseURL }) => {
    const invitation = 'http://invitation.test/'
    await page.route(invitation, route =>
      route.fulfill({
        contentType: 'text/html',
        body: `<a href="${baseURL}/solo?lang=en">Open single player</a>`
      })
    )
    await page.goto(invitation)
    const link = page.getByRole('link', { name: 'Open single player' })
    await link.click()
    const lines = page.getByRole('button', { name: 'Menu' })
    await expect(lines).toBeVisible()
    await page.goBack()
    await expect(link).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await lines.click()
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('button', { name: 'Leave', exact: true })
      .click()
    const start = page.getByRole('button', { name: 'Single player' })
    await expect(start).toBeVisible()
    await page.goBack()
    await expect(lines).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    await page.goBack()
    await expect(link).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    await page.goForward()
    await expect(start).toBeVisible()
    expect(await page.goForward()).toBeNull()
    await expect(start).toBeVisible()
  }
)

test(
  'corner.follows-history: Back, Forward and Reload restore the corner in single player',
  { tag: BROWSERS },
  async ({ page }) => {
    await page.goto('/?lang=en')
    const start = page.getByRole('button', { name: 'Single player' })
    const lines = page.getByRole('button', { name: 'Menu' })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await start.click()
    await expect(lines).toBeVisible()
    await lines.click()
    await expect(menu).toBeVisible()
    const length = await page.evaluate(() => history.length)
    await page.goBack()
    await expect(menu).toHaveCount(0)
    await expect(page).toHaveURL('/solo?lang=en')
    await page.goForward()
    await expect(menu).toBeVisible()
    await page.reload()
    await expect(menu).toBeVisible()
    expect(await page.evaluate(() => history.length)).toBe(length)
    await page.goBack()
    await expect(menu).toHaveCount(0)
    await page.reload()
    await expect(lines).toBeVisible()
    await expect(menu).toHaveCount(0)
    await page.goBack()
    await expect(start).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await page.goForward()
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Leave', exact: true }).click()
    await expect(start).toBeVisible()
  }
)
