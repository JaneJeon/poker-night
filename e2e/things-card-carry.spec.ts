import { expect, test, type Locator } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { follow } from './follow.ts'

const centre = (card: Locator) =>
  card.evaluate(e => {
    const r = e.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })

test(
  'drag.is-the-thing: a chosen card stays with a fast hand',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = new Room()
    const table = room.t
    for (const id of ['Ann', 'Ben', 'Cam', 'Dan']) {
      E.sit(table, id, id)
      room.playerOf[id] = id
      room.heard[id + ' browser'] = Date.now()
    }
    E.deal(table, () => 0, Date.now(), 'Ann')
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        const { t } = JSON.parse(String(raw)) as { t: string }
        if (t === 'hi') ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(room.view('Ann')))
    })
    await page.goto('/t/dev?lang=en')
    const card = page.locator('.me .fan li[data-k^=c]').first()
    await card.waitFor()
    await page.waitForTimeout(1700)
    const name = await card.getAttribute('data-k')
    const button = card.locator('button.card')
    const at = await centre(button)
    await page.evaluate(follow)
    await page.mouse.move(at.x, at.y)
    await page.mouse.down()
    await page.mouse.move(at.x + 18, at.y - 10)
    const dragged = page.locator('.me .cards li.drag')
    await expect(dragged).toHaveAttribute('data-k', name!)
    await page.waitForTimeout(100)
    const before = await centre(dragged.locator('span.card.back'))
    await page.mouse.move(at.x + 500, at.y - 180)
    await page.waitForTimeout(120)
    const after = await centre(dragged.locator('span.card.back'))
    expect(after.x - before.x).toBeCloseTo(482, 0)
    expect(after.y - before.y).toBeCloseTo(-170, 0)
    expect(await page.evaluate(() => window.follower.wrong())).toEqual([])

    // A real slip with the pointer staying still must remain a discontinuity.
    await dragged.evaluate(e => {
      const [x, y] = getComputedStyle(e).translate.split(' ')
      e.style.translate = `${parseFloat(x) + 500}px ${y}`
    })
    await expect
      .poll(() => page.evaluate(() => window.follower.wrong()))
      .toEqual([
        expect.stringMatching(new RegExp(`card ${name} jumped 500 px`))
      ])
    await page.mouse.up()
  }
)
