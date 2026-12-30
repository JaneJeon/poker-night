import { expect, test } from '@playwright/test'
import type * as E from '../src/engine.ts'
import { measure } from './measure.ts'
import { moments } from './moments.ts'
import { open } from './table.ts'

const collected = structuredClone(
  moments.find(m => m.name === 'Three are out of chips')!
)
const view = collected.view as ReturnType<typeof E.view>
// The engine records collection by the winner in over.stacked, while gain and got retain the result.
view.hand!.over!.stacked = ['sis']

for (const [width, height] of [
  [360, 640],
  [402, 681]
])
  for (const lang of ['en', 'ko'])
    test.describe(`${width}x${height} ${lang}`, () => {
      test.use({ viewport: { width, height }, locale: lang })
      test(
        'end.won-heap-can-be-stacked: the collected result remains readable',
        { tag: '@phone' },
        async ({ page }) => {
          await open(page, collected, lang)
          const winner = page.locator('.rival[data-id="sis"]')
          const result = winner.locator('.word.result')
          await expect(winner.locator('.cards.told')).toBeVisible()
          await expect(winner.locator('.own .cnt')).toHaveText('1200')
          await expect(winner.locator('.won')).toHaveCount(0)
          await expect(result).toBeVisible()
          await expect(result).toHaveText(
            lang === 'en' ? 'Won 1200' : '1200 땄어요'
          )
          expect(await page.evaluate(measure)).toEqual([])
          const clearance = await winner.evaluate(winner => {
            const count = winner
              .querySelector('.own .cnt')!
              .getBoundingClientRect()
            const result = winner
              .querySelector('.word.result')!
              .getBoundingClientRect()
            const hand = winner.querySelector('.hand')!.getBoundingClientRect()
            return {
              afterCount: result.left - count.right,
              beforeHand: hand.left - result.right
            }
          })
          expect(clearance.afterCount).toBeGreaterThan(0)
          expect(clearance.beforeHand).toBeGreaterThan(0)
        }
      )
    })
