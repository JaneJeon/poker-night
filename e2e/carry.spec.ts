import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'
import { middle } from './hand.ts'
import type { view as tableView } from '../src/engine.ts'

const turn = moments.find(m => m.name === 'Your turn, 4 to call')!

test(
  'drag.is-the-thing: a bet stays drawn while other chips are carried; landing chips appear only once',
  { tag: ['@phone', '@laptop', '@firefox'] },
  async ({ page, isMobile }) => {
    const moment = structuredClone(turn)
    const view = moment.view as ReturnType<typeof tableView> & { me: string }
    const seat = view.hand!.seats.find(s => s.id === view.me)!
    const me = view.players.find(p => p.id === view.me)!
    // The old carry test starts after two whites have already been said as a bet.
    Object.assign(seat, { bet: 2, put: [0, 0, 2] })
    me.has[2] -= 2
    me.chips -= 2
    view.hand!.pot[2] += 2
    view.options!.call -= 2
    await open(page, moment, 'en')
    const bet = page.locator(
      isMobile ? '[data-side=me] g.c' : '.side.b [data-side=me] g.c'
    )
    const realBet = () =>
      bet.evaluateAll(chips => chips.filter(c => !c.closest('.ghost')).length)
    expect(await realBet()).toBe(2)
    const stack = page.locator('.slot[data-col=w0]')
    const { x, y } = await middle(stack)
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 160, { steps: 6 })
    await expect(page.locator('.hold g.c').first()).toBeVisible()
    expect(await realBet()).toBe(2)

    // Install the observer before release, then inspect the frame just before each flight starts.
    await page.evaluate(() => {
      const air = document.getElementById('air')!
      const observer = new MutationObserver(() => {
        const flying = [...air.querySelectorAll<SVGElement>('[data-fly]')]
        if (!flying.length) return
        observer.disconnect()
        for (const movement of document.getAnimations()) {
          movement.pause()
          movement.currentTime = -1
        }
        let missing = 0
        const doubled = flying.filter(chip => {
          const goal = document.querySelector(
            `#app g.c[data-id="${chip.dataset.fly}"]`
          )
          if (!goal) {
            missing++
            return false
          }
          return (
            Number(getComputedStyle(goal).opacity) > 0 &&
            getComputedStyle(goal).visibility !== 'hidden'
          )
        }).length
        window.carryFlight = { flying: flying.length, missing, doubled }
      })
      observer.observe(air, { childList: true })
    })
    await page.mouse.up()
    await expect
      .poll(() => page.evaluate(() => window.carryFlight))
      .toBeDefined()
    const flight = await page.evaluate(() => window.carryFlight!)
    expect(flight.flying).toBeGreaterThan(0)
    expect(flight.missing).toBe(0)
    expect(flight.doubled).toBe(0)
    await settle(page)
    await expect(page.locator('.hold,[data-fly]')).toHaveCount(0)
  }
)

test(
  'finger.top-thing-gets-touch: the bottom of a staged chip answers above the cards',
  { tag: '@phone' },
  async ({ page }) => {
    await open(page, turn, 'en')
    const stack = page.locator('.slot[data-col=w0]')
    const at = await middle(stack)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x, at.y - 160, { steps: 6 })
    await page.mouse.up()
    await settle(page)
    const front = page.locator('.me .fore button').first()
    await expect(front).toBeVisible()
    const before = await front.locator('g.c').count()
    expect(before).toBeGreaterThan(0)
    const box = (await front.boundingBox())!
    const point = { x: box.x + box.width / 2, y: box.y + box.height - 2 }
    expect(
      await front.evaluate(
        (button, point) =>
          document.elementFromPoint(point.x, point.y)?.closest('button') ===
          button,
        point
      )
    ).toBe(true)
    await page.mouse.click(point.x, point.y)
    await settle(page)
    await expect(page.locator('.me .fore button g.c')).toHaveCount(before - 1)
  }
)

declare global {
  interface Window {
    carryFlight?: { flying: number; missing: number; doubled: number }
  }
}
