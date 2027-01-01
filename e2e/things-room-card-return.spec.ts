import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { button } from './buttons.ts'
import { finishedForReturn } from './return-fixture.ts'
import { showdownRoom } from './showdown.ts'
import { watchSound, heard } from './audio.ts'

interface RoomReturnFrame {
  width: number
  returned: number
  gathered: boolean
  separate: boolean
  togetherAtDeck: boolean
  rootCards: number
  newVisible: number
  canAct: boolean
  heldTop: number
}

declare global {
  interface Window {
    returnSweepStarts: { at: number; ahead: number }[]
    returnTapeWaiting: boolean
    releaseReturnTape: () => void
    roomReturns: {
      frames: RoomReturnFrame[]
      done: boolean
      seenReturn: boolean
    }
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

async function watchReturn(page: Page) {
  return page.evaluate(() => {
    const oldCards = document.querySelectorAll(
      '.hand .cards li:not(.gap,.hole)'
    ).length
    const watch = {
      frames: [] as RoomReturnFrame[],
      done: false,
      seenReturn: false
    }
    window.roomReturns = watch
    let previous: DOMRect[] = []
    const visible = (e: Element) => {
      const css = getComputedStyle(e)
      return css.visibility === 'visible' && Number(css.opacity) > 0.95
    }
    const apart = (a: DOMRect, b: DOMRect) =>
      a.right < b.left ||
      a.left > b.right ||
      a.bottom < b.top ||
      a.top > b.bottom
    requestAnimationFrame(function frame() {
      const moving = [
        ...document.querySelectorAll<HTMLElement>('#air [data-return-card]')
      ]
      const pile = moving.map(c => c.getBoundingClientRect())
      const deck = document.querySelector('.deck')!.getBoundingClientRect()
      const cards = [
        ...document.querySelectorAll('.hand .cards li:not(.gap,.hole)')
      ]
      const still =
        pile.length === previous.length &&
        pile.every(
          (r, i) =>
            Math.abs(r.x - previous[i].x) < 0.4 &&
            Math.abs(r.y - previous[i].y) < 0.4 &&
            Math.abs(r.width - previous[i].width) < 0.4
        )
      if (moving.length) watch.seenReturn = true
      watch.frames.push({
        width: innerWidth,
        returned: moving.length,
        gathered:
          moving.length === oldCards &&
          still &&
          moving.every(c => c.classList.contains('back')) &&
          pile.every(r => r.width > r.height),
        separate: pile.every(r => apart(r, deck)),
        togetherAtDeck:
          moving.length === oldCards &&
          pile.every(
            r =>
              r.width < r.height &&
              Math.abs(r.x + r.width / 2 - deck.x - deck.width / 2) <
                deck.width * 0.4 &&
              Math.abs(r.y + r.height / 2 - deck.y - deck.height / 2) <
                deck.width * 0.4
          ),
        rootCards: cards.length,
        newVisible: watch.seenReturn
          ? cards.filter(
              c => visible(c) && [...c.querySelectorAll('.card')].some(visible)
            ).length
          : 0,
        canAct: !!document.querySelector('.bar button:enabled'),
        heldTop: document.querySelectorAll('#air .held2').length
      })
      previous = pile
      if (!watch.done) requestAnimationFrame(frame)
    })
    return oldCards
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
      await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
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
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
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
