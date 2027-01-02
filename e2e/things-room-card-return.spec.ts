import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { button } from './buttons.ts'
import { expectPickTwo, finishedForReturn } from './return-fixture.ts'
import { showdownRoom } from './showdown.ts'
import { watchSound, heard } from './audio.ts'
import { watchReturn, type RoomReturnFrame } from './room-return-watch.ts'

declare global {
  interface Window {
    returnSweepStarts: { at: number; ahead: number }[]
    returnTapeWaiting: boolean
    releaseReturnTape: () => void
  }
}

async function watchReturnSweeps(page: Page) {
  await page.addInitScript(() => {
    window.returnSweepStarts = []
    const start = Reflect.get(AudioBufferSourceNode.prototype, 'start')
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration?: number
    ) {
      // The shove cuts on the tape lie between the card and riffle cuts.
      if (offset > 7.8 && offset < 9.5)
        window.returnSweepStarts.push({
          at: performance.now(),
          ahead: when - this.context.currentTime
        })
      if (duration === undefined) start.call(this, when, offset)
      else start.call(this, when, offset, duration)
    }
  })
}

// Delay delivery of the real decoded recording until after the interruption.
async function holdReturnTape(page: Page) {
  await page.addInitScript(() => {
    window.returnTapeWaiting = false
    const decode = Reflect.get(OfflineAudioContext.prototype, 'decodeAudioData')
    Reflect.set(
      OfflineAudioContext.prototype,
      'decodeAudioData',
      async function (this: OfflineAudioContext, ...args: unknown[]) {
        const buffer = (await Reflect.apply(decode, this, args)) as AudioBuffer
        await new Promise<void>(resolve => {
          window.releaseReturnTape = resolve
          window.returnTapeWaiting = true
        })
        return buffer
      }
    )
  })
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(
    `card.returns-separately: the room's crosswise pile joins the deck before dealing (${reducedMotion})`,
    { tag: ['@phone', '@laptop'] },
    async ({ page }, info) => {
      const table = finishedForReturn(reducedMotion === 'reduce' ? 2 : 1)
      const { room, open } = showdownRoom(table)
      await page.emulateMedia({ reducedMotion })
      await open(page, table.dealer!)
      const next = button(page, 'Next hand')
      await expect(next).toBeEnabled()
      const oldCards = await watchReturn(page)
      await page.waitForFunction(() => window.roomReturns.frames.length > 0)
      if (info.project.name === 'phone') await next.tap()
      else await next.click()
      await expectPickTwo(page)
      const frames = await page.evaluate(() => {
        window.roomReturns.done = true
        return window.roomReturns.frames
      })
      await info.attach('room return frames', {
        body: JSON.stringify(frames),
        contentType: 'application/json'
      })
      // The room's folded hands are drawn as a squared pile.
      expect(oldCards).toBe(22)
      const gathered = frames.findIndex(f => f.gathered)
      const merged = frames.findIndex(f => f.togetherAtDeck)
      const dealt = frames.findIndex(f => f.newVisible > 0)
      expect(gathered).toBeGreaterThan(0)
      expect(frames[gathered].separate).toBe(true)
      expect(merged).toBeGreaterThan(gathered)
      expect(dealt).toBeGreaterThan(merged)
      expect(
        frames
          .filter(f => f.returned)
          .every(f => f.rootCards === 0 && !f.canAct)
      ).toBe(true)
      expect(room.t.hand?.no).toBe(2)
      await expect(page.locator('#air [data-return-card]')).toHaveCount(0)
      await expect(page.locator('.hand .cards li:not(.gap,.hole)')).toHaveCount(
        16
      )
    }
  )
}

test(
  'card.returns-separately: the first room deal has no return pile',
  { tag: '@phone' },
  async ({ page }) => {
    const table = E.newTable()
    for (const id of ['me', 'other']) E.sit(table, id, id)
    table.dealer = 'me'
    const { open } = showdownRoom(table)
    await open(page, 'me')
    await expect(button(page, 'Deal')).toBeEnabled()
    await page.evaluate(() => {
      const returns = {
        frames: [] as RoomReturnFrame[],
        done: false,
        seenReturn: false
      }
      window.roomReturns = returns
      const observe = new MutationObserver(() => {
        if (document.querySelector('#air [data-return-card]'))
          returns.seenReturn = true
      })
      observe.observe(document.querySelector('#air')!, { childList: true })
    })
    await button(page, 'Deal').tap()
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
    expect(await page.evaluate(() => window.roomReturns.seenReturn)).toBe(false)
  }
)

test(
  'card.returns-separately: coming back during the room return never replays the old cards',
  { tag: '@laptop' },
  async ({ page }) => {
    const table = finishedForReturn(1)
    const { room, open } = showdownRoom(table)
    await watchReturnSweeps(page)
    await open(page, 'me')
    await expect(button(page, 'Next hand')).toBeEnabled()
    await button(page, 'Next hand').click()
    await expect(page.locator('#air [data-return-card]')).toHaveCount(22)
    const interruptedAt = await page.evaluate(() => {
      const at = performance.now()
      Object.defineProperty(document, 'hidden', {
        configurable: true,
        value: true
      })
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        value: 'hidden'
      })
      document.dispatchEvent(new Event('visibilitychange'))
      return at
    })
    await expect(page.locator('#air [data-return-card]')).toHaveCount(0)
    await expect(page.locator('.hand .cards li:not(.gap,.hole)')).toHaveCount(
      16
    )
    await page.evaluate(() => {
      Reflect.deleteProperty(document, 'hidden')
      Reflect.deleteProperty(document, 'visibilityState')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
    expect(room.t.hand?.no).toBe(2)
    await expect(page.locator('#air [data-return-card]')).toHaveCount(0)
    // Cross the original merge sweep's due time after restoring visibility.
    await page.waitForTimeout(750)
    const sweeps = await page.evaluate(() => window.returnSweepStarts)
    expect(sweeps.every(s => s.at <= interruptedAt && s.ahead <= 0.025)).toBe(
      true
    )
  }
)

test(
  'card.returns-separately: pulling the deck for the next room hand returns the carried card before dealing',
  { tag: '@laptop' },
  async ({ page }) => {
    const { open } = showdownRoom(finishedForReturn(1))
    await open(page, 'me')
    await expect(button(page, 'Next hand')).toBeEnabled()
    const hit = await page.locator('button.deck').evaluate(e => {
      const r = e.getBoundingClientRect()
      return {
        pointerEvents: getComputedStyle(e).pointerEvents,
        onDeck:
          document
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            ?.closest('button.deck') === e
      }
    })
    expect(hit).toEqual({ pointerEvents: 'auto', onDeck: true })
    const deck = await page.locator('button.deck').boundingBox()
    expect(deck).not.toBeNull()
    await watchReturn(page)
    await page.waitForFunction(() => window.roomReturns.frames.length > 0)
    const x = deck!.x + deck!.width / 2
    const y = deck!.y + deck!.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 150, y - 80, { steps: 8 })
    await page.mouse.up()
    await expectPickTwo(page)
    const frames = await page.evaluate(() => {
      window.roomReturns.done = true
      return window.roomReturns.frames
    })
    expect(frames.some(f => f.heldTop === 1)).toBe(true)
    const gathered = frames.findIndex(f => f.gathered)
    const dealt = frames.findIndex(f => f.newVisible > 0)
    expect(gathered).toBeGreaterThan(0)
    expect(dealt).toBeGreaterThan(gathered)
    expect(frames.slice(gathered, dealt).every(f => f.heldTop === 0)).toBe(true)
    await expect(page.locator('#air .held2')).toHaveCount(0)
  }
)

for (const cold of [false, true]) {
  test(
    `card.returns-separately: rotating during the gather retargets the same cards and cancels pending sweeps (${cold ? 'cold' : 'warm'} tape)`,
    { tag: '@phone' },
    async ({ page }, info) => {
      await watchSound(page)
      await watchReturnSweeps(page)
      if (cold) await holdReturnTape(page)
      const { open } = showdownRoom(finishedForReturn(1))
      await open(page, 'me')
      if (cold) await page.waitForFunction(() => window.returnTapeWaiting)
      else await page.waitForTimeout(350)
      const next = button(page, 'Next hand')
      await expect(next).toBeEnabled()
      await watchReturn(page)
      await next.tap()
      await expect(page.locator('#air [data-return-card]')).toHaveCount(22)
      if (cold) await page.waitForTimeout(100)
      else await page.waitForFunction(() => window.returnSweepStarts.length > 0)
      await page.setViewportSize({ width: 745, height: 393 })
      await page.waitForFunction(() =>
        window.roomReturns.frames.some(f => f.width === 745 && f.gathered)
      )
      const retargetedAt = await page.evaluate(() => performance.now())
      if (cold) await page.evaluate(() => window.releaseReturnTape())
      await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
      const frames = await page.evaluate(() => {
        window.roomReturns.done = true
        return window.roomReturns.frames
      })
      await info.attach('rotated room return frames', {
        body: JSON.stringify(frames),
        contentType: 'application/json'
      })
      const gathered = frames.findIndex(f => f.width === 745 && f.gathered)
      const merged = frames.findIndex(f => f.width === 745 && f.togetherAtDeck)
      const dealt = frames.findIndex(f => f.newVisible > 0)
      expect(gathered).toBeGreaterThan(0)
      expect(frames[gathered].separate).toBe(true)
      expect(merged).toBeGreaterThan(gathered)
      expect(dealt).toBeGreaterThan(merged)
      await heard(page)
      const sweeps = await page.evaluate(() => window.returnSweepStarts)
      if (cold) expect(sweeps).toEqual([])
      else expect(sweeps.length).toBeGreaterThan(0)
      expect(sweeps.every(s => s.at <= retargetedAt && s.ahead <= 0.025)).toBe(
        true
      )
      await expect(page.locator('#air [data-return-card]')).toHaveCount(0)
    }
  )
}

test(
  'back.no-replay: several missed acts interrupt a room return and show the current round',
  { tag: '@phone' },
  async ({ page }) => {
    const { room, open, broadcast } = showdownRoom(finishedForReturn(1))
    await open(page, 'me')
    await expect(button(page, 'Next hand')).toBeEnabled()
    await button(page, 'Next hand').tap()
    await expect(page.locator('#air [data-return-card]')).toHaveCount(22)
    await page.evaluate(() => {
      window.catchUpMotions = 0
      const animate = Reflect.get(Element.prototype, 'animate')
      Element.prototype.animate = function (frames, options) {
        if (this.closest('.cards,.deck,.won,#air')) window.catchUpMotions++
        return animate.call(this, frames, options)
      }
    })
    const h = room.t.hand!
    for (const seat of h.seats)
      room.take(seat.id, { t: 'pick', cards: seat.down.slice(0, 2), no: h.no })
    const deal = () => room.take(room.t.dealer!, { t: 'deal', v: room.t.v })
    deal()
    while (!room.t.hand!.due) {
      const h = room.t.hand!
      room.take(h.seats[h.turn].id, {
        t: 'act',
        move: { k: 'check' },
        no: h.no,
        n: h.n
      })
    }
    deal()
    expect(room.t.hand!.street).toBe(2)
    broadcast()
    await expect(page.getByText('Round 2', { exact: true })).toBeVisible()
    await expect(page.locator('#air [data-return-card]')).toHaveCount(0)
    expect(await page.evaluate(() => window.catchUpMotions)).toBe(0)
  }
)

test(
  'card.returns-separately: a stalled screen still presents the settled return pile before joining',
  { tag: '@phone' },
  async ({ page }, info) => {
    const { open } = showdownRoom(finishedForReturn(1))
    await open(page, 'me')
    await watchReturn(page)
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector('#air [data-return-card]')) return
        observer.disconnect()
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            // Let the gather animation begin, then miss more than its entire old
            // combined gather/hold/join timeline on the main thread.
            const until = performance.now() + 1100
            while (performance.now() < until) {
              /* deliberately stalled screen */
            }
          })
        )
      })
      observer.observe(document.querySelector('#air')!, { childList: true })
    })
    await expect(button(page, 'Next hand')).toBeEnabled()
    await button(page, 'Next hand').tap()
    // This test deliberately blocks rendering for over a second. The frame
    // assertions below, not elapsed wall time, establish the presentation.
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible({
      timeout: 12000
    })
    const frames = await page.evaluate(() => {
      window.roomReturns.done = true
      return window.roomReturns.frames
    })
    await info.attach('stalled return frames', {
      body: JSON.stringify(frames),
      contentType: 'application/json'
    })
    const gathered = frames.findIndex(f => f.gathered)
    const joined = frames.findIndex(f => f.togetherAtDeck)
    const dealt = frames.findIndex(f => f.newVisible > 0)
    expect(gathered).toBeGreaterThan(0)
    expect(frames[gathered].separate).toBe(true)
    expect(joined).toBeGreaterThan(gathered)
    expect(dealt).toBeGreaterThan(joined)
    const leaving = frames.findIndex((f, i) => i > gathered && !f.gathered)
    expect(leaving).toBeGreaterThan(gathered + 1)
    expect(frames[leaving].at - frames[gathered].at).toBeGreaterThanOrEqual(150)
    expect(frames.slice(gathered, dealt).every(f => !f.canAct)).toBe(true)
  }
)

test(
  'card.returns-separately: a slow last card finishes before choosing even with another player ready',
  { tag: '@phone' },
  async ({ page }) => {
    const { room, open, take } = showdownRoom(finishedForReturn(1))
    await open(page, 'me')
    await expect(button(page, 'Next hand')).toBeEnabled()
    await page.evaluate(() => {
      const animate = Reflect.get(Element.prototype, 'animate')
      Element.prototype.animate = function (frames, options) {
        const motion = animate.call(this, frames, options)
        if (
          this.matches('.cards li[data-at]') &&
          this.querySelector('button')
        ) {
          motion.effect!.updateTiming({ duration: 2000 })
          motion.id = 'slow-deal'
        }
        return motion
      }
    })
    await button(page, 'Next hand').tap()
    await page.waitForFunction(() =>
      document.getAnimations().some(a => a.id === 'slow-deal')
    )
    const h = room.t.hand!
    for (const s of h.seats.filter(s => s.id !== 'me'))
      take(s.id, { t: 'pick', cards: s.down.slice(0, 2), no: h.no })
    const prompt = page.getByText('Pick two', { exact: true })
    await expect(prompt).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          document
            .getAnimations()
            .filter(a => a.id === 'slow-deal' && a.playState === 'running')
            .length
      )
    ).toBe(0)
  }
)
