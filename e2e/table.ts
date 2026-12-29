import type { Page } from '@playwright/test'
import type { Moment, Step } from './moments.ts'

const NO_SUCH_ROOM = 4404

// Opens the page at one moment. There's no server behind it: all the page ever hears is this one view.
export async function open(page: Page, moment: Moment, lang: string) {
  const { view, path = '/t/dev', keep = {}, gone } = moment
  let show = () => {}
  await page.routeWebSocket(/\/ws\//, ws => {
    if (gone) {
      void ws.close({ code: NO_SUCH_ROOM })
      return
    }
    ws.onMessage(said => {
      if (String(said).includes('"hi"')) ws.send('{"hi":1}')
    })
    show = () => ws.send(JSON.stringify(view))
    show()
  })
  await page.addInitScript(keep => {
    for (const k in keep) localStorage.setItem(k, keep[k])
  }, keep)
  await page.clock.install()
  await page.goto(`${path}?lang=${lang}`)
  await settle(page)
  if (moment.doing) await act(page, moment.doing)
  return {
    // Some things are fitted to the screen when they're drawn, and what's in your hand was picked up at the old size.
    async resize(size: string) {
      const [width, height] = size.split('x').map(Number)
      await page.setViewportSize({ width, height })
      if (moment.doing) await page.reload()
      else show()
      await settle(page)
      if (moment.doing) await act(page, moment.doing)
    }
  }
}

async function act(page: Page, steps: Step[]) {
  for (const [what, selector, which] of steps) {
    const thing = page.locator(selector).nth(which)
    if (what === 'tap') await thing.click()
    else {
      const box = (await thing.boundingBox())!
      const x = box.x + box.width / 2
      const y = box.y + box.height / 4
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x - 20, y - 60, { steps: 5 })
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
