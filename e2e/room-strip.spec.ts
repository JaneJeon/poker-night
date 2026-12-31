import { expect } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'
import { button } from './buttons.ts'
import { moments } from './moments.ts'

const view = (name: string) =>
  moments.find(moment => moment.name === name)!.view

test(
  'the strip keeps the room link, round and menu in step with the table',
  {
    tag: ['@phone', '@finger', '@laptop', '@firefox']
  },
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined })
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: (url: string) => {
            sessionStorage.setItem('copied', url)
            return Promise.resolve()
          }
        }
      })
    })
    let publish!: (state: unknown) => void
    const asked: string[] = []
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        const { t } = JSON.parse(String(raw)) as { t: string }
        if (t === 'hi') ws.send('{"hi":1}')
        else if (t !== 'hold' && t !== 'look') asked.push(t)
      })
      publish = state => ws.send(JSON.stringify(state))
      publish(view('Alone in a new room'))
    })
    await page.goto('/t/dev?lang=en')
    const strip = page.locator('.strip')
    const send = strip.getByRole('button', { name: 'Send the link' })
    await expect(send).toBeVisible()
    await expect(page.locator('.bar button')).toHaveCount(0)
    await send.click()
    await expect(
      strip.getByRole('button', { name: 'Link copied' })
    ).toBeVisible()
    expect(await page.evaluate(() => sessionStorage.getItem('copied'))).toBe(
      new URL('/t/dev', page.url()).href
    )
    expect(asked).toEqual([])
    const menu = strip.getByRole('button', { name: 'Menu' })
    await menu.click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    publish(view('Only two of you'))
    await expect(page.locator('.round')).toHaveText('Round 1')
    await expect(
      strip.getByRole('button', { name: /Send the link|Link copied/ })
    ).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(menu).toBeVisible()
    await page.setViewportSize({ width: 1470, height: 800 })
    await expect(page.locator('.pot .round')).toHaveText('Round 1')
    await expect(strip.locator('.round')).toHaveCount(0)
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(strip.locator('.round')).toHaveText('Round 1')
    await expect(page.locator('.pot .round')).toHaveCount(0)
    const link = strip.getByRole('button', {
      name: /Send the link|Link copied/
    })
    const boxes = await Promise.all(
      [strip.locator('.round'), link, menu].map(e => e.boundingBox())
    )
    const [roundBox, linkBox, menuBox] = boxes.map(box => box!)
    expect(roundBox.x + roundBox.width).toBeLessThanOrEqual(linkBox.x)
    expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(menuBox.x)
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(320)
    // Enter would Check if focus on the link did not take precedence.
    await expect(button(page, 'Check')).toBeEnabled()
    await link.focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(
      strip.getByRole('button', { name: 'Link copied' })
    ).toBeVisible()
    await page.setViewportSize({ width: 402, height: 681 })
    publish(view('Round 1, Mom starts'))
    await expect(
      strip.getByRole('button', { name: /Send the link|Link copied/ })
    ).toHaveCount(0)
    await menu.click()
    await expect(
      page
        .getByRole('dialog')
        .getByRole('button', { name: /Send the link|Link copied/ })
    ).toBeVisible()
    expect(asked).toEqual([])
  }
)

test(
  'room.alone-shows-send: a person can join through the strip link even while a hand is playing',
  { tag: ['@phone', '@finger'] },
  async ({ page, browser, baseURL }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: undefined })
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: (url: string) => {
            sessionStorage.setItem('link', url)
            return Promise.resolve()
          }
        }
      })
    })
    await page.goto('/')
    await pressNewRoom(page)
    await page.getByRole('textbox').fill('Ari')
    await page.getByRole('button', { name: 'Sit down', exact: true }).click()
    const strip = page.locator('.strip')
    await strip.getByRole('button', { name: 'Send the link' }).tap()
    await expect(
      strip.getByRole('button', { name: 'Link copied' })
    ).toBeVisible()
    const link = (await page.evaluate(() =>
      sessionStorage.getItem('link')
    )) as string
    expect(link).toBe(page.url())

    const others = await Promise.all([
      browser.newContext({ baseURL }),
      browser.newContext({ baseURL })
    ])
    const [bo, cy] = await Promise.all(others.map(c => c.newPage()))
    async function join(guest: typeof page, name: string) {
      await guest.goto(link)
      await guest.getByRole('textbox').fill(name)
      await guest.getByRole('button', { name: 'Sit down', exact: true }).click()
      await expect(guest.locator('.me .purse')).toBeVisible()
    }
    try {
      await join(bo, 'Bo')
      await expect(
        page.locator('.rival').filter({ hasText: 'Bo' })
      ).toBeVisible()
      await button(page, 'Deal').click()
      await expect(page.locator('.choosing .fan')).toBeVisible()
      await expect(
        strip.getByRole('button', { name: /Send the link|Link copied/ })
      ).toBeVisible()
      await join(cy, 'Cy')
      await expect(
        page.locator('.rival').filter({ hasText: 'Cy' })
      ).toBeVisible()
      await expect(cy.locator('.me .fan')).toHaveCount(0)
      await expect(cy.locator('.me .lane')).toContainText('Next hand')
      await expect(page.locator('.choosing .fan')).toBeVisible()
    } finally {
      for (const context of others) await context.close()
    }
  }
)
