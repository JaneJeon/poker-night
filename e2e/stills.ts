import type { Page, TestInfo } from '@playwright/test'

// For viewing the room together. Playwright still supplies traces and screenshots on failure.
export async function still(page: Page, info: TestInfo, name: string) {
  if (process.env.TABLE_STILLS === '1')
    await page.screenshot({ path: info.outputPath(name) })
}
