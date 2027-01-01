import { expect, test, type Page } from '@playwright/test'
import { button } from './buttons.ts'
import { watchSound, heard } from './audio.ts'
import { beforeEnd, showdownRoom } from './showdown.ts'
import * as E from '../src/engine.ts'

interface RoomFrame {
  ms: number
  backs: number
  old: number
  faces: number
  names: string[]
  marked: number
  marking: boolean
  awarded: number
  flying: number
  wonWord: boolean
  dealer: string | undefined
  deckMoving: boolean
  next: boolean
}
declare global {
  interface Window {
    roomEndWatch: { frames: RoomFrame[]; turns: string[]; done: boolean }
  }
}

/** Watch the actual cards, chips and animations on a room table. */
async function watch(page: Page, who: string, winner = '~1') {
  await page.evaluate(
    ({ who, winner }) => {
      const state = {
        frames: [] as RoomFrame[],
        turns: [] as string[],
        done: false
      }
      window.roomEndWatch = state
      // A busy browser can miss a half-turned frame. Observe each old side as
      // the actual turn creates it, independently of the frame samples.
      const turns = new MutationObserver(records => {
        for (const record of records)
          for (const node of record.addedNodes)
            if (node instanceof HTMLElement && node.matches('.card.old'))
              state.turns.push((record.target as HTMLElement).dataset.k!)
      })
      turns.observe(document.querySelector('.cloth')!, {
        childList: true,
        subtree: true
      })
      const started = performance.now()
      const moving = (e: Element) =>
        e
          .getAnimations({ subtree: true })
          .some(a => a.playState !== 'idle' && a.playState !== 'finished')
      const visible = (e: Element) => {
        const css = getComputedStyle(e)
        return css.visibility === 'visible' && Number(css.opacity) > 0.98
      }
      requestAnimationFrame(function frame(now) {
        const cards = [
          ...document.querySelectorAll('.hand .cards:not(.folded-cards) > li')
        ]
        const sides = cards.flatMap(c =>
          visible(c) ? [...c.querySelectorAll('.card')].filter(visible) : []
        )
        const words = [...document.querySelectorAll('.word')].map(
          w => w.textContent
        )
        const names = words.filter(
          w => w === 'Three sevens' || w === 'Fives and twos'
        )
        const award = [
          ...document.querySelectorAll<HTMLElement>('.won .heap g.c')
        ]
        const flights = new Set(
          [...document.querySelectorAll<HTMLElement>('#air [data-fly]')].map(
            e => e.dataset.fly
          )
        )
        const flying = award.filter(
          c => flights.has(c.dataset.id) || !visible(c)
        ).length
        const deck = document.querySelector('.deck')!
        const holder = deck.closest<HTMLElement>('.patch')!
        const dealer = holder.classList.contains('me') ? who : holder.dataset.id
        const deckMoving = moving(deck)
        const next = [...document.querySelectorAll('.bar button:enabled')].some(
          b => b.textContent?.includes('Next hand')
        )
        state.frames.push({
          ms: now - started,
          backs: sides.filter(c => c.classList.contains('back')).length,
          old: sides.filter(c => c.classList.contains('old')).length,
          faces: sides.filter(
            c => !c.classList.contains('back') && !c.classList.contains('old')
          ).length,
          names,
          marked: cards.filter(c => c.matches('.key,.spare')).length,
          marking: names.length > 0 && cards.some(moving),
          awarded: award.length,
          flying,
          wonWord: words.some(l => /^Won \d+$/.test(l)),
          dealer,
          deckMoving,
          next
        })
        if (award.length > 0 && !flying && dealer === winner && !deckMoving) {
          state.done = true
          turns.disconnect()
        } else requestAnimationFrame(frame)
      })
    },
    { who, winner }
  )
  await page.waitForFunction(() => window.roomEndWatch.frames.length > 0)
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(
    `end.hand-is-named, end.read-before-chips, end.deck-goes-to-winner: both room views (${reducedMotion})`,
    { tag: ['@phone', '@finger'] },
    async ({ page, browser, baseURL }, info) => {
      const { room, open } = showdownRoom(beforeEnd())
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 402, height: 681 },
        deviceScaleFactor: 2,
        hasTouch: true,
        isMobile: true,
        reducedMotion
      })
      const peer = await context.newPage()
      try {
        await page.emulateMedia({ reducedMotion })
        for (const [p, id] of [
          [page, 'me'],
          [peer, '~1']
        ] as const) {
          await open(p, id)
          await expect(p.locator('.me .hand')).toBeVisible()
          if (reducedMotion === 'no-preference')
            await p.addStyleTag({
              content:
                '.told .spare .card { transition: filter 1.8s !important; }'
            })
          await watch(p, id)
        }
        await expect(button(page, 'Call 2')).toBeEnabled()
        await page.waitForTimeout(400)
        await page.bringToFront()
        await button(page, 'Call 2').click()
        expect(room.t.hand!.over!.win).toBe('~1')
        const views = await Promise.all(
          [page, peer].map(async p => {
            await p.waitForFunction(() => window.roomEndWatch.done)
            return p.evaluate(() => window.roomEndWatch)
          })
        )
        await info.attach('room frames', {
          body: JSON.stringify(views),
          contentType: 'application/json'
        })
        await expect(button(peer, 'Next hand')).toBeEnabled({ timeout: 12000 })
        for (const { frames, turns } of views) {
          expect(frames[0].backs).toBe(6)
          if (reducedMotion === 'no-preference') {
            expect(turns).toHaveLength(6)
            expect(new Set(turns).size).toBe(6)
          } else expect(turns).toEqual([])
          expect(
            frames.filter(
              f =>
                (f.backs > 0 || f.faces !== 14) && (f.names.length || f.marked)
            )
          ).toEqual([])
          const named = frames.find(f => f.names.length === 2)!
          expect(named).toMatchObject({
            backs: 0,
            faces: 14,
            marked: 14,
            awarded: 0,
            wonWord: false
          })
          const settled = frames.find(f => f.names.length === 2 && !f.marking)!
          const award = frames.find(f => f.awarded > 0)!
          expect(award.ms - settled.ms).toBeGreaterThan(1000)
          expect(frames.filter(f => f.awarded === 0 && f.wonWord)).toEqual([])
          const landed = frames.findIndex(
            f => f.awarded === 8 && f.flying === 0
          )
          const pass = frames.findIndex(f => f.dealer === '~1')
          expect(landed).toBeGreaterThan(0)
          expect(pass).toBeGreaterThan(landed)
          expect(frames.slice(0, pass).every(f => !f.next)).toBe(true)
        }
      } finally {
        await context.close()
      }
    }
  )
}

for (const scenario of ['fold', 'all-in last card', 'dealer wins'] as const) {
  test(
    `end.deck-goes-to-winner: room ${scenario}`,
    { tag: '@finger' },
    async ({ page }, info) => {
      const table = beforeEnd(scenario === 'all-in last card')
      if (scenario === 'dealer wins') table.dealer = '~1'
      const expected = structuredClone(table)
      if (scenario === 'all-in last card') E.nextCard(expected)
      else E.act(expected, 'me', { k: scenario === 'fold' ? 'fold' : 'call' })
      const winner = expected.hand!.over!.win
      const { room, open } = showdownRoom(table)
      await open(page)
      await watch(page, 'me', winner)
      const choice = button(
        page,
        scenario === 'fold'
          ? 'Fold'
          : scenario === 'all-in last card'
            ? 'Deal'
            : 'Call 2'
      )
      await expect(choice).toBeEnabled()
      await page.waitForTimeout(400)
      await choice.click()
      await page.waitForFunction(() => window.roomEndWatch.done)
      const frames = await page.evaluate(() => window.roomEndWatch.frames)
      await info.attach('room frames', {
        body: JSON.stringify(frames),
        contentType: 'application/json'
      })
      expect(room.t.hand!.over!.win).toBe(winner)
      if (scenario === 'fold') {
        expect(room.t.hand!.over!.showdown).toBe(false)
        expect(frames.every(f => !f.names.length && !f.marked && !f.old)).toBe(
          true
        )
      }
      if (scenario === 'all-in last card') {
        expect(frames.find(f => f.names.length === 2)).toMatchObject({
          faces: 28,
          backs: 0,
          marked: 28,
          awarded: 0
        })
        const settled = frames.find(f => f.marked === 28 && !f.marking)!
        const award = frames.find(f => f.awarded > 0)!
        expect(award.ms - settled.ms).toBeGreaterThan(1000)
      }
      const landed = frames.findIndex(f => f.awarded > 0 && !f.flying)
      const pass = frames.findIndex(f => f.dealer === winner)
      expect(landed).toBeGreaterThan(0)
      if (scenario === 'dealer wins')
        expect(frames.every(f => f.dealer === '~1' && !f.deckMoving)).toBe(true)
      else expect(pass).toBeGreaterThan(landed)
    }
  )
}

for (const interrupt of ['stall', 'look away'] as const) {
  test(
    `end.hand-is-named, back.no-replay: room can ${interrupt} during a turn`,
    { tag: '@finger' },
    async ({ page }) => {
      const { open } = showdownRoom(beforeEnd())
      await open(page)
      await page.evaluate(interrupt => {
        const observer = new MutationObserver(() => {
          if (!document.querySelector('.card.old')) return
          observer.disconnect()
          document.documentElement.dataset.interruptedTurn = 'true'
          if (interrupt === 'stall') {
            for (const e of document.querySelectorAll('.hand .cards'))
              for (const a of e.getAnimations({ subtree: true })) a.pause()
          } else {
            Object.defineProperty(document, 'hidden', {
              value: true,
              configurable: true
            })
            Object.defineProperty(document, 'visibilityState', {
              value: 'hidden',
              configurable: true
            })
            document.dispatchEvent(new Event('visibilitychange'))
            requestAnimationFrame(() => {
              Reflect.deleteProperty(document, 'hidden')
              Reflect.deleteProperty(document, 'visibilityState')
              document.dispatchEvent(new Event('visibilitychange'))
            })
          }
        })
        observer.observe(document.querySelector('.cloth')!, {
          childList: true,
          subtree: true
        })
      }, interrupt)
      await expect(button(page, 'Call 2')).toBeEnabled()
      await page.waitForTimeout(400)
      await button(page, 'Call 2').click()
      await expect(page.locator('html')).toHaveAttribute(
        'data-interrupted-turn',
        'true'
      )
      await expect(page.getByText('Three sevens', { exact: true })).toBeVisible(
        { timeout: 12000 }
      )
      await expect(page.locator('.card.old')).toHaveCount(0)
      await expect(page.locator('.won .heap g.c')).toHaveCount(8, {
        timeout: 12000
      })
      if (interrupt === 'look away') {
        expect(
          await page.evaluate(
            () => document.querySelectorAll('#air [data-fly]').length
          )
        ).toBe(0)
        expect(
          await page.evaluate(
            () =>
              document
                .querySelector('.deck')!
                .getAnimations()
                .filter(a => a.playState === 'running').length
          )
        ).toBe(0)
      }
    }
  )
}

test(
  'card.turns-once, sound.card-turns: a returning seat turns its private backs only at the public reveal',
  { tag: '@finger' },
  async ({ page }, info) => {
    await watchSound(page)
    const table = beforeEnd()
    const { room, open } = showdownRoom(table)
    // This hand was dealt before the previous browser left. The real Room must
    // still conceal each card from the browser that claims the place.
    room.dealtTo = {
      no: table.hand!.no,
      tokens: { me: ['prior-browser', 'prior-browser', 'prior-browser'] }
    }
    delete room.playerOf.me
    room.playerOf['prior-browser'] = 'me'
    await open(page)
    await expect(page.locator('.door-questions')).toBeVisible()
    // Other seats may still be here; only the former browser's place is free to claim.
    await page.getByRole('button', { name: 'Yes, that’s me' }).click()
    expect(room.playerOf.me).toBe('me')
    expect(room.view('me').hand!.seats.find(s => s.id === 'me')!.down).toEqual([
      null,
      null,
      null
    ])
    await expect(page.locator('.me li[data-k^=u] > .card.back')).toHaveCount(3)
    await expect(page.locator('.me .sec .card.edge')).toHaveCount(0)
    await expect(page.locator('.me [data-do=peek]')).toHaveCount(0)
    const keys = (row: string) =>
      page
        .locator(row)
        .evaluateAll(cards => cards.map(c => (c as HTMLElement).dataset.k!))
    const hidden = [...table.hand!.seats.find(s => s.id === 'me')!.down]
    const backs = await keys('.me .sec li')
    expect(backs).toEqual(['u2', 'u0', 'u1'])
    const openCards = await keys('.me .pub li')
    await watch(page, 'me')
    await expect(button(page, 'Call 2')).toBeEnabled()
    await page.waitForTimeout(400)
    const cuts = () =>
      page.evaluate(
        () => window.audioProof.offsets.filter(o => o > 4.8 && o < 7.8).length
      )
    const before = await cuts()
    await button(page, 'Call 2').click()
    await page.waitForFunction(() => window.roomEndWatch.done)
    const { frames, turns } = await page.evaluate(() => window.roomEndWatch)
    await info.attach('returning seat frames', {
      body: JSON.stringify({ frames, turns }),
      contentType: 'application/json'
    })
    expect(frames[0].backs).toBe(6)
    expect(frames.find(f => f.names.length === 2)).toMatchObject({
      backs: 0,
      faces: 14,
      marked: 14,
      awarded: 0
    })
    expect(turns).toHaveLength(6)
    expect(new Set(turns).size).toBe(6)
    await heard(page)
    expect((await cuts()) - before).toBe(6)
    expect(await keys('.me .pub li')).toEqual(openCards)
    const revealed = backs.map(k => `c${hidden[Number(k.slice(1))]}`)
    expect(await keys('.me .sec li')).toEqual(revealed)
    await page.reload()
    await expect(page.getByText('Three sevens', { exact: true })).toBeVisible()
    await expect(page.locator('.card.old')).toHaveCount(0)
    expect(await keys('.me .sec li')).toEqual(revealed)
    await page.mouse.click(2, 2)
    await page.waitForTimeout(600)
    expect(await cuts()).toBe(0)
  }
)
