import { expect, type Page } from '@playwright/test'
import { MAIN } from './buttons.ts'

// Both do whatever there is to do, until it is as it should be.
export async function playUntil(
  pages: Page[],
  done: () => Promise<boolean>,
  timeout = 45_000
) {
  await expect(async () => {
    if (await done()) return
    for (const page of pages) {
      const fan = page.locator('.choosing .fan [data-do=mark]')
      const chosen = page.locator('.choosing .pub .sel')
      const mayChoose =
        (await fan.count()) && !(await page.locator('.bar.wait').count())
      if (mayChoose && (await chosen.count()) < 2)
        await fan.first().click({ timeout: 1000 })
      const button = page.locator(`${MAIN}:enabled`)
      if (await button.count()) await button.click({ timeout: 1000 })
    }
    expect(await done()).toBe(true)
  }).toPass({ intervals: [100], timeout })
}
