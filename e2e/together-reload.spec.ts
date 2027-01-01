import { expect, test, type Page } from '@playwright/test'
import { browserMoments } from './moments.ts'
import { Room, type Message } from '../src/room.ts'

declare global {
  interface Window {
    tableMotions: string[]
  }
}

async function watchMotions(page: Page) {
  await page.addInitScript(() => {
    window.tableMotions = []
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      if (this.closest('.me .stock')) window.tableMotions.push('own stacks')
      else if (this.closest('.rival .stock'))
        window.tableMotions.push('other stacks')
      else if (this.closest('.cards, .deck, .heap, .won, [data-fly]'))
        window.tableMotions.push('table')
      return animate.call(this, frames, options)
    }
  })
}

const motions = (page: Page) => page.evaluate(() => window.tableMotions)
const counts = (page: Page) =>
  page.locator('.purse .n, .rival .own .n').allTextContents()
const tags = { tag: ['@laptop', '@firefox', '@finger'] }

for (const name of ['Choose two to show', 'Everyone else folded']) {
  test(`reload.stays: ${name} is still on reload`, tags, async ({ page }) => {
    const moment = browserMoments.find(m => m.name === name)!
    await watchMotions(page)
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        if ((JSON.parse(String(raw)) as Message).t === 'hi') ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(moment.view))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.me .purse')).toBeVisible()
    const before = await counts(page)
    expect(before.length).toBeGreaterThan(1)
    expect(await motions(page)).toEqual([])
    await page.reload()
    await expect(page.locator('.me .purse')).toBeVisible()
    expect(await counts(page)).toEqual(before)
    expect(await motions(page)).toEqual([])
  })
}

for (const claim of [false, true]) {
  test(
    `place.${claim ? 'take-back-when-not-here: existing chips stay' : 'sit-brings-300: only your new chips arrive'}`,
    tags,
    async ({ page }) => {
      const room = new Room()
      room.take('ann', { t: 'sit', name: 'Ann' })
      room.heard['ann connection'] = room.now
      if (claim) room.take('robin', { t: 'sit', name: 'Robin' })
      await watchMotions(page)
      await page.routeWebSocket(/\/ws\//, ws => {
        ws.onMessage(raw => {
          const message = JSON.parse(String(raw)) as Message
          if (message.t === 'hi') ws.send('{"hi":1}')
          else if (message.t === 'sit' || message.t === 'claim') {
            room.take('visitor', message)
            ws.send(JSON.stringify(room.view('visitor')))
          }
        })
        ws.send(JSON.stringify(room.view('visitor')))
      })
      await page.goto('/t/dev?lang=en')
      if (claim) {
        await expect(page.getByText('Are you Robin?')).toBeVisible()
        await page.getByRole('button', { name: 'Yes, that’s me' }).click()
      } else {
        await page.getByRole('textbox').fill('Robin')
        await page
          .getByRole('button', { name: 'Sit down', exact: true })
          .click()
      }
      await expect(page.locator('.me .purse .n')).toHaveText('300')
      await expect(page.locator('.rival .own .n')).toHaveText('300')
      expect(await motions(page)).toEqual(
        claim ? [] : Array(4).fill('own stacks')
      )
    }
  )
}
