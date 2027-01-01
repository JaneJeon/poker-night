import { expect, test } from '@playwright/test'
import { button } from './buttons.ts'
import { finishedForReturn } from './return-fixture.ts'
import { showdownRoom } from './showdown.ts'

for (const motion of ['no-preference', 'reduce'] as const)
  test(
    `pick.after-landing: number keys wait for the next hand to land (${motion})`,
    { tag: '@laptop' },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion })
      const table = finishedForReturn(1)
      const { open } = showdownRoom(table)
      await open(page, table.dealer!)
      await expect(button(page, 'Next hand')).toBeEnabled()
      await page.keyboard.press('Space')
      const selected = page.locator('.me .pub button[data-do=mark]')
      await page.waitForFunction(
        () =>
          document.querySelectorAll('.me .fan button[data-do=mark]').length ===
            4 && document.querySelector('.bar.wait')
      )
      await page.keyboard.press('1')
      await expect(selected).toHaveCount(0)
      await page.locator('.bar:not(.wait)').waitFor({ state: 'attached' })
      await expect(selected).toHaveCount(0)
      await page.keyboard.press('1')
      await page.keyboard.press('2')
      await expect(selected).toHaveCount(2)
      await expect(button(page, 'Show these two')).toBeEnabled()
    }
  )
