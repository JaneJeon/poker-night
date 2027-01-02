import { expect, test } from '@playwright/test'
import { ME, raisedToTwelve } from '../test/wager-fixture.ts'
import { player, worth } from '../src/engine.ts'
import { mine } from './solo.ts'
import { settle } from './table.ts'
import { open, state } from './wager-page.ts'

for (const client of ['room', 'solo'] as const)
  for (const lang of ['en', 'ko'])
    test(
      `bet.payment-before-press: ${client} completes a call of nine with five more (${lang})`,
      { tag: '@phone' },
      async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 568 })
        const t = raisedToTwelve()
        await open(page, client, t, lang)
        const button = page.locator(
          ':is(.buttons,.bar) [data-side=middle] button'
        )
        const send = async (key: string, n: number) => {
          for (let i = 0; i < n; i++) {
            await page.keyboard.press(key)
            await settle(page)
          }
        }
        await send('ArrowUp', 4)
        const check = async () => {
          await expect(button).toContainText(lang === 'en' ? 'Call 9' : '콜 9')
          await expect(button).toContainText(
            lang === 'en' ? '4 picked · 5 from stack' : '선택 4 · 내 칩에서 5'
          )
          expect(
            await button.evaluate(e => {
              const b = e.getBoundingClientRect()
              const s = e.querySelector('small')!.getBoundingClientRect()
              return (
                s.left >= b.left && s.right <= b.right && s.bottom <= b.bottom
              )
            })
          ).toBe(true)
        }
        await check()
        await send('ArrowUp', 6)
        await expect(button).toContainText(lang === 'en' ? 'Pay 10' : '지금 10')
        await send('ArrowDown', 6)
        await check()
        let extra: string[] = []
        if (client === 'solo') {
          const before = await mine(page, 'stacks', 'white')
          const b = (await button.boundingBox())!
          await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
          await page.mouse.down()
          await settle(page)
          const up = await mine(page, 'stacks', 'white')
          extra = up
            .filter(c => before.some(d => d.id === c.id && d.top - c.top > 3))
            .map(c => c.id)
          expect(extra).toHaveLength(5)
          await page.mouse.move(5, 100)
          await page.mouse.up()
          await settle(page)
          expect(await mine(page, 'stacks', 'white')).toEqual(before)
          await check()
        }
        const before = await state(page, client, t)
        expect(worth(before.hand!.pot)).toBe(24)
        expect(player(before, ME).chips).toBe(296)
        await button.tap()
        await expect
          .poll(async () => player(await state(page, client, t), ME).chips)
          .toBe(287)
        const result = await state(page, client, t)
        expect(result.hand!.seats.find(s => s.id === ME)!.bet).toBe(12)
        expect(worth(result.hand!.pot)).toBe(33)
        if (client === 'solo') {
          await settle(page)
          expect((await mine(page, 'bet', 'white')).map(c => c.id)).toEqual(
            expect.arrayContaining(extra)
          )
        }
      }
    )
