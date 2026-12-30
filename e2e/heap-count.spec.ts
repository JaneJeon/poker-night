import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { settle } from './table.ts'

const moment = (name: string) => moments.find(m => m.name === name)!.view

test(
  'heap.number-is-the-heap: the count follows the chips from the bet spots to the heap',
  { tag: ['@phone', '@laptop', '@firefox', '@finger'] },
  async ({ page }) => {
    let send: (view: unknown) => void
    await page.routeWebSocket(/\/ws\//, ws => {
      send = view => ws.send(JSON.stringify(view))
      ws.onMessage(raw => {
        if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
      })
      send(moment('Two have called, Sis hasn’t'))
    })
    await page.clock.install()
    await page.goto('/t/dev?lang=en')
    await settle(page)

    const label = page.locator('.pot .sum')
    const count = async (n: number) => {
      await expect(label.locator('span')).toHaveText(String(n))
      await expect(label).toHaveAttribute('aria-label', `Pot ${n}`)
    }
    await expect(page.locator('.pot .heap g.c[data-c=w]')).toHaveCount(4)
    await count(4)

    send!(moment('Round 1 is over'))
    await settle(page)
    await count(4)

    // Hold the chip flights so we can read the count before they arrive.
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const animate = Element.prototype.animate
      Element.prototype.animate = function (frames, options) {
        const animation = animate.call(this, frames, options)
        if (this.matches('[data-fly]')) animation.pause()
        return animation
      }
    })
    send!(moment('Round 2, your turn, nobody has bet'))
    const flying = page.locator('[data-fly]')
    await expect(flying.first()).toBeAttached()
    await count(4)
    const remaining = await flying.count()
    const landed = await flying.first().evaluate(chip => {
      const colour = chip.querySelector('g.c')!.getAttribute('data-c')
      chip.getAnimations()[0].finish()
      return colour === 'k' ? 50 : colour === 'r' ? 10 : 1
    })
    await expect(flying).toHaveCount(remaining - 1)
    await count(4 + landed)
    await settle(page)
    await expect(flying).toHaveCount(0)
    await count(44)
  }
)
