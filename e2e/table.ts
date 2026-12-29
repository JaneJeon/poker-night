import type { Page } from '@playwright/test'
import type { Moment } from './moments.ts'

const NO_SUCH_ROOM = 4404

// Opens the page at one moment. There's no server behind it: all the page ever hears is this one view.
// What comes back shows it once more.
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
  return () => show()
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
