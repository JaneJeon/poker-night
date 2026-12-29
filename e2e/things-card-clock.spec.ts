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
      let earlierFrame = requestAnimationFrame(function load() {
        if (++frame % 3 === 1) {
          const start = performance.now()
          while (performance.now() - start < 38) {
            /* a slow earlier frame callback */
          }
        }
        earlierFrame = requestAnimationFrame(load)
      })
      addEventListener(
        'stop-card-clock-load',
        () => cancelAnimationFrame(earlierFrame),
        { once: true }
      )
    })
    await page.evaluate(follow)
    const beforeFlight = await page.evaluate(() =>
      window.follower.movingCardSamples()
    )
    await page.locator('.keys [data-do=deal]').click()
    await page.waitForTimeout(3400)
    await expect(page.locator('.rival .cards li')).toHaveCount(12)
    await expect(page.locator('.me .fan [data-do=mark]')).toHaveCount(4)
    const flight = await page.evaluate(() => ({
      wrong: window.follower.wrong(),
      movingCards: window.follower.movingCardSamples()
    }))
    expect(flight.wrong).toEqual([])
    expect(flight.movingCards).toBeGreaterThan(beforeFlight)
    // A real discontinuity must still fail the same distance check. Stop the
    // simulated load, then inject between actual follower observations.
    const sample = await page.evaluate(async () => {
      dispatchEvent(new Event('stop-card-clock-load'))
      const card = document.querySelector<HTMLElement>('.rival .cards li')!
      const id = `${card.closest<HTMLElement>('.rival')!.dataset.k} ${card.dataset.k}`
      const face = card.firstElementChild!
      card.style.transition = 'none'
      await window.follower.nextFrame()

      // A card crossing 600px in 50ms exceeds the existing 70 + 9*ms bound.
      // A busy machine may still miss that interval, so retry based on timing
      // alone. The first bounded observation must detect the jump.
      let offset = 0
      const deadline = performance.now() + 5000
      do {
        const before = face.getBoundingClientRect()
        offset = offset === 0 ? 600 : 0
        card.style.translate = `${offset}px 0`
        const frame = await window.follower.nextFrame()
        const after = face.getBoundingClientRect()
        const moved = Math.hypot(after.x - before.x, after.y - before.y)
        if (frame.ms <= 50) return { ...frame, moved, id }
      } while (performance.now() < deadline)
      throw new Error('No follower observation within 50ms after stopping load')
    })
    expect(sample.moved).toBeCloseTo(600, 0)
    const fault = `card ${sample.id} jumped ${Math.round(sample.moved)} px`
    expect(sample.faults).toContain(fault)
    expect(await page.evaluate(() => window.follower.wrong())).toContain(
      `the start: ${fault}`
    )
  }
)
