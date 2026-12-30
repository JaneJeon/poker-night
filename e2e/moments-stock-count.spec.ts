import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { open } from './table.ts'

const CALLED = moments.find(m => m.name === 'Your turn, 4 to call')!

test.use({ viewport: { width: 360, height: 640 } })

for (const lang of ['en', 'ko'])
  test(
    `word.never-overlaps: stock counts stay before the bet lane (${lang})`,
    { tag: '@phone' },
    async ({ page }) => {
      await open(page, CALLED, lang)
      const counts = page.locator('.rival .own .cnt')
      await expect(counts).toHaveText(['295', '295', '295'])
      const clearance = await counts.evaluateAll(counts =>
        counts.map(count => {
          const rival = count.closest('.rival')!
          const stock = rival.querySelector('.own .stock')!
          const lane = rival.querySelector('.lane')!
          const box = count.getBoundingClientRect()
          return {
            afterStock: box.left - stock.getBoundingClientRect().right,
            beforeBet: lane.getBoundingClientRect().left - box.right
          }
        })
      )
      for (const { afterStock, beforeBet } of clearance) {
        expect(afterStock).toBeGreaterThan(0)
        expect(beforeBet).toBeGreaterThan(0)
      }
    }
  )
