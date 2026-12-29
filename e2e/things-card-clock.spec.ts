import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { follow } from './follow.ts'

test(
  'card.four-face-you: cards move smoothly even when frame callbacks run late',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const table = E.newTable()
    for (const id of ['me', 'Robin', 'Avery', 'Sam']) E.sit(table, id, id)
    table.dealer = 'me'
    const view = () =>
      structuredClone({
        ...E.view(table, 'me', () => true),
        me: 'me',
        was: null,
        skipIn: {},
        deal: !E.playing(table)
      })
    const before = view()
    let seed = 71
    const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    E.deal(table, rng, Date.now(), 'me')
    table.v++
    const after = view()
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        const { t } = JSON.parse(String(raw)) as { t: string }
        if (t === 'hi') ws.send('{"hi":1}')
        else if (t === 'deal') ws.send(JSON.stringify(after))
      })
      ws.send(JSON.stringify(before))
    })
    await page.goto('/t/dev?lang=en')
    await page.locator('.keys [data-do=deal]').waitFor()
    await page.waitForTimeout(450)
    await page.evaluate(() => {
      let frame = 0
      requestAnimationFrame(function load() {
        if (++frame % 3 === 1) {
          const start = performance.now()
          while (performance.now() - start < 38) {
            /* a slow earlier frame callback */
          }
        }
        requestAnimationFrame(load)
      })
    })
    await page.evaluate(follow)
    await page.locator('.keys [data-do=deal]').click()
    await page.waitForTimeout(3400)
    const wrong = await page.evaluate(() => window.follower.wrong())
    expect(wrong).toEqual([])
    await expect(page.locator('.rival .cards li')).toHaveCount(12)
    // A real discontinuity must still fail the frame check.
    await page
      .locator('.rival .cards li')
      .first()
      .evaluate(e => {
        e.style.translate = '1200px 0'
        e.style.transition = 'none'
      })
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.follower
            .wrong()
            .some(f => f.includes('card') && f.includes('jumped'))
        )
      )
      .toBe(true)
  }
)
