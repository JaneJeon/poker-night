import type { Page } from '@playwright/test'

// Puts one person at a table that isn't there: the page thinks it talks to the server, and all it ever hears is this one view.
// What comes back shows it once more.
export async function seat(page: Page, view: unknown) {
  let show = () => {}
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(said => {
      if (String(said).includes('"hi"')) ws.send('{"hi":1}')
    })
    show = () => ws.send(JSON.stringify(view))
    show()
  })
  return () => show()
}

// Everything that moves arrives, without anyone waiting for it: the page's clock is ours (page.clock), and what it animates is ended.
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
