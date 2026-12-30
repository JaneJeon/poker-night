import type { Page, WebSocketRoute } from '@playwright/test'
import type { Moment, Step } from './moments.ts'
import { middle } from './hand.ts'

const NO_SUCH_ROOM = 4404

// Opens the page at one moment. There's no server behind it: all the page ever hears is this one view.
export async function open(
  page: Page,
  moment: Moment,
  lang: string,
  onSocket?: (socket: WebSocketRoute) => void
) {
  const { view, path = '/t/dev', keep = {}, gone } = moment
  await page.routeWebSocket(/\/ws\//, ws => {
    if (gone) {
      void ws.close({ code: NO_SUCH_ROOM })
      return
    }
    ws.onMessage(said => {
      if (String(said).includes('"hi"')) ws.send('{"hi":1}')
    })
    ws.send(JSON.stringify(view))
    onSocket?.(ws)
  })
  await page.addInitScript(keep => {
    for (const k in keep) localStorage.setItem(k, keep[k])
  }, keep)
  await page.clock.install()
  await page.goto(`${path}?lang=${lang}`)
  await settle(page)
  if (moment.doing) await act(page, moment.doing)
}

async function act(page: Page, steps: Step[]) {
  for (const [what, selector, which = 0] of steps) {
    const thing = page.locator(selector).nth(which)
    if (what === 'tap') await thing.click()
    else if (what === 'press') {
      await thing.hover()
      await page.mouse.down()
    } else if (what === 'lay') {
      // A mouse click lifts chips above their stack. To lay one on the cloth,
      // take the top chip and release it over the actual staging place.
      const { x, y } = await thing.evaluate(slot => {
        const chip = [...slot.querySelectorAll('g.c')].at(-1)!
        const box = chip.getBoundingClientRect()
        const x = box.x + box.width / 2
        for (let y = box.top + 1; y < box.bottom; y++)
          if (document.elementFromPoint(x, y)?.closest('.slot') === slot)
            return { x, y }
        throw new Error('Top chip is outside its stack hit area')
      })
      await page.mouse.move(x, y)
      await page.mouse.down()
      const spot = await middle(page.locator('.me .spot'))
      await page.mouse.move(spot.x, spot.y, { steps: 8 })
      await page.mouse.up()
    } else {
      const box = (await thing.boundingBox())!
      const x = box.x + box.width / 2
      const y =
        what === 'lift' ? box.y + box.height - 8 : box.y + box.height / 4
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(what === 'lift' ? x : x - 20, y - 60, { steps: 5 })
    }
    await settle(page)
  }
}

// Everything that moves arrives, without anyone waiting for it: the page's clock is moved on, and what it animates is ended.
export async function settle(page: Page) {
  for (let i = 0; i < 2; i++) {
    await page.clock.runFor(700)
    await page.evaluate(async () => {
      for (const a of document.getAnimations())
        if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish()
      await document.fonts.ready
    })
  }
}
