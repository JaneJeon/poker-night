import { expect, test, type Page } from '@playwright/test'
import { button } from './buttons.ts'
import { beforeEnd, showdownRoom } from './showdown.ts'
import type * as E from '../src/engine.ts'

interface Frame {
  ms: number
  named: boolean
  marking: boolean
  awarded: number
  flying: number
  dealer: string | undefined
  deckMoving: boolean
  returning: number
  returnJoined: boolean
  dealing: boolean
  cardsMoving: boolean
  actions: string[]
}
declare global {
  interface Window {
    lagWatch: { frames: Frame[]; done: boolean }
    catchUpMotions: number
    catchUpReceived: boolean
  }
}

/** Follow the caller through the last award and the first cards of the next hand. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const state = { frames: [] as Frame[], done: false }
    window.lagWatch = state
    const started = performance.now()
    const moving = (e: Element) =>
      e
        .getAnimations({ subtree: true })
        .some(a => a.playState !== 'finished' && a.playState !== 'idle')
    requestAnimationFrame(function frame(now) {
      const cards = [...document.querySelectorAll('.hand .cards')]
      const named = [...document.querySelectorAll('.word')].some(
        w => w.textContent === 'Fives and twos'
      )
      const awarded = [
        ...document.querySelectorAll<SVGGElement>('.won .heap g.c')
      ]
      const flights = new Set(
        [...document.querySelectorAll<HTMLElement>('#air [data-fly]')].map(
          e => e.dataset.fly
        )
      )
      const flying = awarded.filter(
        c =>
          flights.has(c.dataset.id) ||
          Number(getComputedStyle(c).opacity) < 0.98
      ).length
      const deck = document.querySelector('.deck')!
      const holder = deck.closest<HTMLElement>('.patch')!
      const dealer = holder.classList.contains('me') ? 'me' : holder.dataset.id
      const deckBox = deck.getBoundingClientRect()
      const returned = [...document.querySelectorAll('#air [data-return-card]')]
      const returnJoined =
        returned.length > 0 &&
        returned.every(card => {
          const r = card.getBoundingClientRect()
          return (
            r.width < r.height &&
            Math.abs(r.x + r.width / 2 - deckBox.x - deckBox.width / 2) <
              deckBox.width * 0.4 &&
            Math.abs(r.y + r.height / 2 - deckBox.y - deckBox.height / 2) <
              deckBox.width * 0.4
          )
        })
      const fan = document.querySelector('.choosing .me .fan')
      const dealing = !!fan
      const cardsMoving = cards.some(moving)
      state.frames.push({
        ms: now - started,
        named,
        marking: named && cardsMoving,
        awarded: awarded.length,
        flying,
        dealer,
        deckMoving: moving(deck),
        returning: returned.length,
        returnJoined,
        dealing,
        cardsMoving,
        actions: [
          ...document.querySelectorAll(
            '.bar button:enabled, .me button.deck.soon'
          )
        ].map(b => b.textContent ?? 'Deal')
      })
      if (
        dealing &&
        fan.querySelectorAll('button.card').length === 4 &&
        !cardsMoving
      )
        state.done = true
      else requestAnimationFrame(frame)
    })
  })
  await page.waitForFunction(() => window.lagWatch.frames.length > 0)
}

for (const mode of ['late view', 'slow shade', 'loose top card'] as const) {
  test(
    `end.read-before-chips, end.deck-goes-to-winner: a consecutive room deal (${mode})`,
    {
      tag:
        mode === 'slow shade'
          ? ['@phone', '@finger']
          : mode === 'loose top card'
            ? '@phone'
            : '@finger'
    },
    async ({ page, browser, baseURL }, info) => {
      const table = beforeEnd()
      const no = table.hand!.no
      const { room, open, messages, take } = showdownRoom(table, (who, type) =>
        mode === 'late view' && who === 'me' && type === 'act' ? 1500 : 0
      )
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 402, height: 681 },
        hasTouch: true,
        isMobile: true
      })
      const peer = await context.newPage()
      try {
        await open(page)
        await open(peer, '~1')
        if (mode === 'slow shade')
          await page.addStyleTag({
            content:
              '.told .spare .card { transition: filter 1.8s !important; }'
          })
        await watch(page)
        await expect(button(page, 'Call 2')).toBeEnabled()
        await page.waitForTimeout(400)
        await page.bringToFront()
        await button(page, 'Call 2').click()
        await expect(button(peer, 'Next hand')).toBeEnabled({ timeout: 12000 })
        if (mode === 'loose top card') {
          // The winner waits until the other browser has also shown the loose card.
          await page.waitForFunction(() => {
            const deck = document.querySelector('.deck.off')
            return deck && !deck.getAnimations({ subtree: true }).length
          })
        }
        const atDeal = await page.evaluate(() => window.lagWatch.frames.at(-1))
        await button(peer, 'Next hand').click()
        expect(room.t.hand!.no).toBe(no + 1)
        // Another seated browser can have picked while this display is still busy.
        // Its real Room act is sent during the queued end/deal, just like a third socket's view.
        const other = room.t.hand!.seats.find(s => s.id === '~0')!
        expect(
          take('~0', { t: 'pick', cards: other.down.slice(0, 2), no: no + 1 })
        ).toBe(true)
        const earlyPick = await page.evaluate(() => ({
          done: window.lagWatch.done,
          frame: window.lagWatch.frames.at(-1)
        }))
        expect(earlyPick.done).toBe(false)
        await page.bringToFront()
        // An obsolete shortcut must not send anything even while the newer act is queued.
        await page.keyboard.press('Space')
        await expect(peer.locator('.me .fan button')).toHaveCount(4)
        await expect.poll(async () => peer.locator('.bar.wait').count()).toBe(0)
        await peer.bringToFront()
        await peer.keyboard.press('1')
        await peer.keyboard.press('2')
        await expect(button(peer, 'Show these two')).toBeEnabled({
          timeout: 12000
        })
        const beforePick = await page.evaluate(() => window.lagWatch.done)
        await button(peer, 'Show these two').click()
        await expect
          .poll(() => room.t.hand!.seats.find(s => s.id === '~1')!.pick)
          .toBeTruthy()
        await page.waitForFunction(() => window.lagWatch.done)
        const frames = await page.evaluate(() => window.lagWatch.frames)
        await info.attach('lag frames', {
          body: JSON.stringify({
            frames,
            atDeal,
            beforePick,
            earlyPick,
            messages
          }),
          contentType: 'application/json'
        })
        const named = frames.findIndex(f => f.named)
        const settled = frames.find(f => f.named && !f.marking)!
        const award = frames.find(f => f.awarded > 0)!
        const landed = frames.findIndex(f => f.awarded === 8 && f.flying === 0)
        const transfer = frames.findIndex(f => f.dealer === '~1' && !f.dealing)
        const deckLanded = frames.findIndex(
          (f, i) =>
            i > transfer && f.dealer === '~1' && !f.deckMoving && !f.dealing
        )
        const returned = frames.findIndex(f => f.returning > 0)
        const joined = frames.findIndex(f => f.returnJoined)
        const deal = frames.findIndex(f => f.dealing)
        expect(award).toBeDefined()
        expect(award.ms - settled.ms).toBeGreaterThan(1000)
        expect(landed).toBeGreaterThan(0)
        expect(transfer).toBeGreaterThan(landed)
        expect(deckLanded).toBeGreaterThan(transfer)
        expect(returned).toBeGreaterThan(deckLanded)
        expect(joined).toBeGreaterThan(returned)
        expect(deal).toBeGreaterThan(joined)
        // The winner already received the deck before the return began.
        expect(
          frames
            .slice(returned, deal)
            .every(f => !f.deckMoving && f.dealer === '~1')
        ).toBe(true)
        expect(
          frames.slice(named, deal).every(f => f.actions.length === 0)
        ).toBe(true)
        expect(messages.filter(m => m.who === 'me').map(m => m.type)).toEqual([
          'act'
        ])
        await expect(
          page.locator('.rival[data-id="~1"] .cards li[data-k^="c"]')
        ).toHaveCount(2)
        await expect(
          page.locator('.rival[data-id="~0"] .cards li[data-k^="c"]')
        ).toHaveCount(2)
      } finally {
        await context.close()
      }
    }
  )
}

for (const missing of [
  'hidden',
  'several acts',
  'after the opening deal'
] as const) {
  test(
    `back.no-replay: a lagging room viewer crosses to the current hand (${missing})`,
    { tag: '@finger' },
    async ({ page, browser, baseURL }, info) => {
      const table = beforeEnd()
      const no = table.hand!.no
      const { room, open, broadcast } = showdownRoom(table)
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 402, height: 681 },
        hasTouch: true,
        isMobile: true
      })
      const peer = await context.newPage()
      try {
        await open(page)
        await open(peer, '~1')
        await page.addStyleTag({
          content: '.told .spare .card { transition: filter 1.8s !important; }'
        })
        await watch(page)
        await expect(button(page, 'Call 2')).toBeEnabled()
        await page.waitForTimeout(400)
        await page.bringToFront()
        await button(page, 'Call 2').click()
        await expect(button(peer, 'Next hand')).toBeEnabled({ timeout: 12000 })
        await button(peer, 'Next hand').click()
        expect(room.t.hand!.no).toBe(no + 1)
        // Let the actual view delivered over the socket reach the display queue.
        await page.evaluate(
          () =>
            new Promise<void>(done =>
              requestAnimationFrame(() => requestAnimationFrame(() => done()))
            )
        )
        // Check both sides of the hand boundary. A late view can arrive
        // during the previous award or after this screen has dealt four.
        if (missing === 'after the opening deal') {
          await expect(page.locator('.me .fan button')).toHaveCount(4, {
            timeout: 12000
          })
          await expect(page.locator('.bar.wait')).toHaveCount(0)
        }
        const before = await page.evaluate(() => window.lagWatch.frames.at(-1)!)
        expect(before.dealing).toBe(missing === 'after the opening deal')
        await page.evaluate(() => {
          window.catchUpMotions = 0
          window.catchUpReceived = false
          // The previous award can move while the server prepares its next
          // message. Start counting when this browser reads the actual
          // round-two view, before the client draws anything from it.
          const parse = JSON.parse
          JSON.parse = (text, reviver) => {
            const view: unknown = parse(text, reviver)
            if (
              (view as { hand?: { street?: number } } | null)?.hand?.street ===
              2
            ) {
              window.catchUpReceived = true
              window.catchUpMotions = 0
              JSON.parse = parse
            }
            return view
          }
          const animate = Reflect.get(Element.prototype, 'animate')
          Element.prototype.animate = function (frames, options) {
            if (this.closest('.cards,.deck,.won,#air')) window.catchUpMotions++
            return animate.call(this, frames, options)
          }
        })
        if (missing === 'hidden') {
          await page.evaluate(() => {
            Object.defineProperty(document, 'hidden', {
              value: true,
              configurable: true
            })
            Object.defineProperty(document, 'visibilityState', {
              value: 'hidden',
              configurable: true
            })
            window.catchUpReceived = true
            window.catchUpMotions = 0
            document.dispatchEvent(new Event('visibilitychange'))
          })
          await expect(page.locator('.me .fan button')).toHaveCount(4)
          await page.evaluate(() => {
            Reflect.deleteProperty(document, 'hidden')
            Reflect.deleteProperty(document, 'visibilityState')
            document.dispatchEvent(new Event('visibilitychange'))
          })
        } else {
          // Publish only the latest real room view, after several legal acts in the next hand.
          const h = room.t.hand!
          for (const seat of h.seats)
            room.take(seat.id, {
              t: 'pick',
              cards: seat.down.slice(0, 2),
              no: h.no
            })
          const deal = () =>
            room.take(room.t.dealer!, { t: 'deal', v: room.t.v })
          deal()
          while (!room.t.hand!.due) {
            const h = room.t.hand!
            room.take(h.seats[h.turn].id, {
              t: 'act',
              move: { k: 'check' } satisfies E.Move,
              no: h.no,
              n: h.n
            })
          }
          deal()
          expect(room.t.hand!.street).toBe(2)
          broadcast()
          await expect(page.getByText('Round 2', { exact: true })).toBeVisible()
        }
        await expect(page.locator('.card.old,#air [data-fly]')).toHaveCount(0)
        expect(await page.evaluate(() => window.catchUpReceived)).toBe(true)
        expect(await page.evaluate(() => window.catchUpMotions)).toBe(0)
        const evidence = await page.evaluate(() => ({
          frames: window.lagWatch.frames,
          motions: window.catchUpMotions
        }))
        await info.attach('catch-up', {
          body: JSON.stringify({ before, ...evidence }),
          contentType: 'application/json'
        })
      } finally {
        await context.close()
      }
    }
  )
}
