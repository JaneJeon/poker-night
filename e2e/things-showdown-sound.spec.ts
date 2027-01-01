import { expect, test, type Page } from '@playwright/test'
import { button, middleOf, mine } from './solo.ts'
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
    releaseTape: () => void
    turnGripTiming: { shownAt: number; heldAt: number }
    takeChip: () => Promise<void>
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

test(
  'sound.card-turns: a new chip grip cannot cancel an already observed public turn',
  { tag: '@finger' },
  async ({ page }, info) => {
    await watchTurnSound(page)
    await page.addInitScript(() => {
      // Prepare the real recording, but hold its delivery to the speaker until
      // the new grip. The public turn and the later pickup should both sound.
      const heldTape = new Promise<void>(resolve => {
        window.releaseTape = resolve
      })
      // Release the existing recording as soon as a real new grip is drawn.
      // This keeps the overlap within its physical contact window even if the
      // next Playwright request is delayed by another browser on the runner.
      const timing = (window.turnGripTiming = { shownAt: 0, heldAt: 0 })
      const observer = new MutationObserver(() => {
        if (
          !timing.shownAt &&
          [...document.querySelectorAll('.label')].some(
            label => label.textContent === 'Three sevens'
          )
        ) {
          timing.shownAt = performance.now()
          void window.takeChip()
        }
        if (
          !timing.shownAt ||
          !document.querySelector('.thing[data-at="fingers"]')
        )
          return
        timing.heldAt = performance.now()
        observer.disconnect()
        window.releaseTape()
      })
      observer.observe(document, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-at']
      })
      const decode = Reflect.get(
        OfflineAudioContext.prototype,
        'decodeAudioData'
      )
      OfflineAudioContext.prototype.decodeAudioData = async function (data) {
        const tape = await decode.call(this, data)
        await heldTape
        return tape
      }
    })
    await openShowdownSolo(page, beforeEnd())
    const choice = button(page, 'Call 2')
    await expect(choice).toBeEnabled()
    // The call uses whites. Locate a red before the turn so the new hover and
    // grip need only genuine pointer events once the public faces are shown.
    const at = middleOf((await mine(page, 'stacks', 'red'))[0])
    // Begin the real pointer gesture on the first named frame. Polling for
    // that name from the driver could itself consume the 400 ms interval.
    await page.exposeFunction('takeChip', async () => {
      await page.mouse.down()
      await page.mouse.move(at.x - 24, at.y - 20)
    })
    await choice.click()
    await page.mouse.move(at.x, at.y)
    await page
      .getByText('Three sevens', { exact: true })
      .waitFor({ state: 'visible', timeout: 10000 })
    await expect
      .poll(async () => (await mine(page, 'fingers')).length)
      .toBeGreaterThan(0)
    const timing = await page.evaluate(() => window.turnGripTiming)
    await info.attach('turn and grip timing', {
      body: JSON.stringify(timing),
      contentType: 'application/json'
    })
    expect(timing.shownAt).toBeGreaterThan(0)
    expect(timing.heldAt).toBeGreaterThan(timing.shownAt)
    expect(timing.heldAt - timing.shownAt).toBeLessThan(400)
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.audioProof.offsets.filter(
              offset => offset > 0.2 && offset < 4
            ).length
        )
      )
      .toBeGreaterThan(0)
    const turns = () =>
      page.evaluate(() => window.heardTurns.filter(s => !s.awarded))
    await expect.poll(async () => (await turns()).length).toBe(6)
    expect((await turns()).every(s => s.visible === 6)).toBe(true)
    await heard(page)
    await page.mouse.up()
  }
)
