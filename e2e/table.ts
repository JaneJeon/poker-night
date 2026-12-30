import type { Page } from '@playwright/test'
import type { Moment } from './moments.ts'
import { layoutFor } from '../src/app/layout/layout.ts'
import { chipSpot, AT_REST } from '../src/app/layout/spot.ts'
import { seatedAround } from '../src/app/table/Table.tsx'
import type { Said } from '../src/app/things/said.ts'
import type { Kind } from '../src/app/things/thing.ts'

const NO_SUCH_ROOM = 4404

// Opens the page at one moment. There's no server behind it: all the page ever hears is this one view.
export async function open(page: Page, moment: Moment, lang: string) {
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
  })
  await page.addInitScript(keep => {
    for (const k in keep) localStorage.setItem(k, keep[k])
  }, keep)
  await page.clock.install()
  await page.goto(`${path}?lang=${lang}`)
  await settle(page)
  for (const [action, selector, which = 0] of moment.doing ?? []) {
    const target = page.locator(selector).nth(which)
    const box = (await target.boundingBox())!
    const isChip = selector.includes('stacks:')
    const x = box.x + (isChip ? box.width / 2 : Math.min(8, box.width / 2))
    const y =
      box.y +
      (action === 'lift' ? box.height - 8 : Math.min(20, box.height / 3))
    if (action === 'tap' && !selector.includes('.thing')) await target.click()
    else if (action === 'tap') await page.mouse.click(x, y)
    else if (action === 'press') {
      await target.hover()
      await page.mouse.down()
    } else {
      await page.mouse.move(x, y)
      await page.mouse.down()
      if (action === 'lay') {
        const id = (await target.getAttribute('data-id'))!
        const kind = id.replace(/\d+$/, '') as Kind
        const layout = layoutFor(
          page.viewportSize()!,
          seatedAround(view as Said)
        )
        const spot = chipSpot(
          layout,
          { place: 'cloth', kind, spot: 0 },
          AT_REST
        )
        await page.mouse.move(
          spot.x + spot.width / 2,
          spot.y + spot.width / 3,
          { steps: 8 }
        )
        await page.mouse.up()
      } else
        await page.mouse.move(x - (action === 'lift' ? 0 : 20), y - 60, {
          steps: 5
        })
    }
    await settle(page)
  }
  if (!moment.hasMenuOpen) return
  await page.locator('.strip-end .icon-button').click()
  await settle(page)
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
