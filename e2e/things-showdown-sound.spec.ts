import { expect, test, type Page } from '@playwright/test'
import { button } from './solo.ts'
import { watchSound, heard } from './audio.ts'
import { button as roomButton } from './buttons.ts'
import {
  beforeEnd,
  beforeAllInCall,
  openShowdownSolo,
  showdownRoom
} from './showdown.ts'

interface HeardTurn {
  awarded: boolean
  visible: number
  offset: number
  time: number
}
declare global {
  interface Window {
    heardTurns: HeardTurn[]
  }
}

/** The real card cuts must start only once the turned faces can be seen. */
async function watchTurnSound(page: Page) {
  await watchSound(page)
  await page.addInitScript(() => {
    window.heardTurns = []
    const start = Reflect.get(AudioBufferSourceNode.prototype, 'start')
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number
    ) {
      if (duration === undefined) start.call(this, when, offset)
      else start.call(this, when, offset, duration)
      if (this.context.state !== 'running' || offset < 4.8 || offset > 7.8)
        return
      const visible = [
        ...document.querySelectorAll('.thing[data-at="hidden"] .card')
      ].filter(card => {
        const face = card.querySelector('.face')
        const back = card.querySelector('.back')!
        const transform = getComputedStyle(card).transform
        return (
          !!face &&
          getComputedStyle(face).visibility === 'visible' &&
          getComputedStyle(back).visibility === 'hidden' &&
          (transform === 'none' ||
            new DOMMatrixReadOnly(transform).m11 >= 0.999)
        )
      }).length
      window.heardTurns.push({
        awarded: !!document.querySelector(
          '.thing[data-at="won"], .won .heap g.c'
        ),
        visible,
        offset,
        time: performance.now()
      })
    }
  })
}

for (const allIn of [false, true]) {
  test(
    `sound.card-turns: ${allIn ? 'all in' : 'showdown'} turns sound once, reconstruction is silent`,
    { tag: '@finger' },
    async ({ page }, info) => {
      await watchTurnSound(page)
      await openShowdownSolo(page, allIn ? beforeAllInCall() : beforeEnd())
      const choice = button(page, allIn ? 'All in 299' : 'Call 2')
      await expect(choice).toBeEnabled()
      await choice.click()
      await expect(button(page, allIn ? 'Deal' : 'Next hand')).toBeEnabled({
        timeout: 12000
      })
      const sounds = await page.evaluate(() => window.heardTurns)
      await info.attach('card audio starts', {
        body: JSON.stringify(sounds),
        contentType: 'application/json'
      })
      await heard(page)
      const count = allIn ? 4 : 6
      // The deck's own contact follows the award. Count the revealed cards only.
      const turns = sounds.filter(s => !s.awarded)
      expect(turns).toHaveLength(count)
      expect(turns.every(s => s.visible === count)).toBe(true)
      await page.reload()
      await expect(button(page, allIn ? 'Deal' : 'Next hand')).toBeEnabled({
        timeout: 12000
      })
      await page.mouse.click(2, 2)
      await page.waitForTimeout(600)
      expect(await page.evaluate(() => window.heardTurns)).toEqual([])
    }
  )
}

for (const allIn of [false, true]) {
  test(
    `sound.card-turns: room ${allIn ? 'all in' : 'showdown'} turns sound once, reconstruction is silent`,
    { tag: '@finger' },
    async ({ page }, info) => {
      await watchTurnSound(page)
      const { room, open } = showdownRoom(
        allIn ? beforeAllInCall() : beforeEnd()
      )
      await open(page)
      const choice = roomButton(page, allIn ? 'All in 299' : 'Call 2')
      await expect(choice).toBeEnabled()
      await page.waitForTimeout(400)
      await choice.click()
      const result = allIn
        ? roomButton(page, 'Deal')
        : page.locator('.won .heap g.c').first()
      await expect(result).toBeVisible({ timeout: 12000 })
      expect(allIn ? room.t.hand!.faceUp : room.t.hand!.over!.showdown).toBe(
        true
      )
      const sounds = await page.evaluate(() => window.heardTurns)
      await info.attach('room card audio starts', {
        body: JSON.stringify(sounds),
        contentType: 'application/json'
      })
      await heard(page)
      expect(sounds.filter(s => !s.awarded)).toHaveLength(allIn ? 4 : 6)
      await page.reload()
      await expect(result).toBeVisible()
      await page.mouse.click(2, 2)
      await page.waitForTimeout(600)
      expect(await page.evaluate(() => window.heardTurns)).toEqual([])
    }
  )
}
