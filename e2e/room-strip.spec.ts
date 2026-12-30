import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'

const view = (name: string) =>
  moments.find(moment => moment.name === name)!.view

test(
  'the strip keeps the room link, round and menu in step with the table',
  {
    tag: ['@finger', '@laptop']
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
      publish(view('Two of four there, you have the deck'))
    })
    await page.goto('/t/dev?lang=en')
    const strip = page.locator('.strip')
    const send = strip.getByRole('button', { name: 'Send the link' })
    await expect(send).toBeVisible()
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
    publish(view('Round 1, Mom starts'))
    await expect(page.locator('.round')).toHaveText('Round 1')
    await expect(send).toHaveCount(0)
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(menu).toBeVisible()
    await page.setViewportSize({ width: 1470, height: 800 })
    await expect(page.locator('.pot .round')).toHaveText('Round 1')
    await expect(strip.locator('.round')).toHaveCount(0)
    await page.setViewportSize({ width: 402, height: 681 })
    await expect(strip.locator('.round')).toHaveText('Round 1')
    await expect(page.locator('.pot .round')).toHaveCount(0)
    expect(asked).toEqual([])
  }
)
