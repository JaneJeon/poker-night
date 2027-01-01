import { expect, test } from '@playwright/test'
import { attachTiming, watchSound, starts, oneCardSound } from './audio.ts'
import { middleOf, mine } from './solo.ts'
import { middle } from './hand.ts'
import {
  hiddenTable,
  openHiddenSolo,
  openRoom,
  peel,
  privateEdges
} from './sound-table.ts'

test.afterEach(attachTiming)

test('sound.first-contact: the first peek survives a refused resume attempt @phone', async ({
  page
}) => {
  await page.addInitScript(() => {
    const resume = Reflect.get(AudioContext.prototype, 'resume')
    let first = true
    AudioContext.prototype.resume = function () {
      if (first) {
        first = false
        return Promise.reject(new Error('controlled first resume failure'))
      }
      return resume.call(this)
    }
  })
  const at = await openHiddenSolo(page)
  await page.waitForTimeout(650)
  await page.touchscreen.tap(at.x, at.y)
  await expect.poll(() => peel(page)).toEqual([1, 1])
  await oneCardSound(page, 0)
})

test('sound.first-contact: a delayed room readiness poll cannot lose the first visible contact @phone', async ({
  page
}) => {
  await watchSound(page)
  await page.addInitScript(() => {
    // Release the decoded tape shortly after the touch, without changing the
    // native sound. The old timer-based readiness poll would wake too late.
    const touched = new Promise<void>(resolve =>
      window.addEventListener('pointerup', () => resolve(), {
        capture: true,
        once: true
      })
    )
    const decode = Reflect.get(OfflineAudioContext.prototype, 'decodeAudioData')
    OfflineAudioContext.prototype.decodeAudioData = async function (data) {
      const tape = await decode.call(this, data)
      await touched
      await new Promise(resolve => setTimeout(resolve, 100))
      return tape
    }
    const later = window.setTimeout.bind(window)
    Reflect.set(
      window,
      'setTimeout',
      (handler: TimerHandler, delay?: number, ...args: unknown[]) =>
        later(handler, delay === 25 ? 450 : delay, ...args)
    )
  })
  await openRoom(page, hiddenTable())
  const target = page.locator('.me button.touch')
  await expect(target).toHaveAttribute('aria-pressed', 'false')
  await target.tap()
  await expect(target).toHaveAttribute('aria-pressed', 'true')
  await oneCardSound(page, 0)
})

for (const client of ['room', 'single player'] as const) {
  test(`sound.first-contact: ${client} returns silently, then hears a new peek @phone`, async ({
    page
  }) => {
    const solo = client === 'single player'
    const at = solo
      ? await openHiddenSolo(page)
      : await (async () => {
          await watchSound(page)
          await openRoom(page, hiddenTable())
          return middle(page.locator('.me button.touch'))
        })()
    await page.touchscreen.tap(at.x, at.y)
    await oneCardSound(page, 0)
    const oldPage = await page.evaluate(() => performance.timeOrigin)
    await page.goto('/?lang=en')
    await page.goBack()
    const restored = solo
      ? privateEdges(page)
      : page.locator('.me button.touch')
    await expect(restored.first()).toBeVisible()
    await page.waitForTimeout(500)
    const samePage =
      (await page.evaluate(() => performance.timeOrigin)) === oldPage
    const previous = samePage ? 1 : 0
    expect(await starts(page)).toBe(previous)
    await page.evaluate(() => window.audioProof.resetSignal())
    const newAt = solo
      ? middleOf((await mine(page, 'hidden', 'card'))[0])
      : await middle(restored)
    await page.touchscreen.tap(newAt.x, newAt.y)
    await oneCardSound(page, previous)
  })
}

test('sound.first-contact: a stuck speaker after returning is replaced by the first real touch @phone', async ({
  page
}) => {
  await page.addInitScript(() => {
    const resume = Reflect.get(AudioContext.prototype, 'resume')
    const contexts = new Set<AudioContext>()
    AudioContext.prototype.resume = function () {
      contexts.add(this)
      return resume.call(this)
    }
    Reflect.set(window, 'interruptSpeaker', async () => {
      // Keep the native engine suspended. A resume on this same engine does
      // nothing, as can happen after an app change on a phone.
      const stuck = [...contexts].at(-1)!
      await stuck.suspend()
      AudioContext.prototype.resume = function () {
        return this === stuck
          ? Promise.reject(new Error('controlled stuck engine'))
          : resume.call(this)
      }
      window.dispatchEvent(
        new PageTransitionEvent('pagehide', { persisted: true })
      )
      window.dispatchEvent(
        new PageTransitionEvent('pageshow', { persisted: true })
      )
    })
  })
  const at = await openHiddenSolo(page)
  await page.touchscreen.tap(at.x, at.y)
  await oneCardSound(page, 0)
  await page.evaluate(() =>
    (Reflect.get(window, 'interruptSpeaker') as () => Promise<void>)()
  )
  // Coming back has already put the previous peek down, without replaying it.
  await expect.poll(() => peel(page)).toEqual([0, 0])
  expect(await starts(page)).toBe(1)
  await page.touchscreen.tap(at.x, at.y)
  await expect.poll(() => peel(page)).toEqual([1, 1])
  await oneCardSound(page, 1)
})
