import type { Locator, Page } from '@playwright/test'
import type { Moment, Step } from './moments.ts'

const NO_SUCH_ROOM = 4404
type Point = [x: number, y: number]
type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>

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
  if (moment.doing) await act(page, moment.doing)
}

const MOVES: Record<
  Step[0],
  (page: Page, thing: Locator, box: Box) => Promise<void>
> = {
  tap: (_, thing) => thing.click(),
  async press(page, thing) {
    await thing.hover()
    await page.mouse.down()
  },
  carry: (page, _, { x, y, width, height }) =>
    drag(page, [x + width / 2, y + height / 4], [-20, -60]),
  lift: (page, _, { x, y, width, height }) =>
    drag(page, [x + width / 2, y + height - 8], [0, -60])
}
async function drag(page: Page, [x, y]: Point, [right, down]: Point) {
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + right, y + down, { steps: 5 })
}
async function act(page: Page, steps: Step[]) {
  for (const [what, selector, which = 0] of steps) {
    const thing = page.locator(selector).nth(which)
    await MOVES[what](page, thing, (await thing.boundingBox())!)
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
