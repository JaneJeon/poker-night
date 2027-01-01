import { expect, test } from '@playwright/test'
import { choose } from '../src/bot.ts'
import * as E from '../src/engine.ts'
import { dice } from '../test/app/evening.ts'
import { button, kept, openSolo } from './solo.ts'
import { settle } from './table.ts'

// The two checked rounds and the last round in #186, just before your Call 2.
function beforeCall(seed: number) {
  const table = E.newTable()
  for (const [id, name] of [
    ['me', '~me'],
    ['~0', '~1'],
    ['~1', '~2'],
    ['~2', '~3']
  ])
    E.sit(table, id, name)
  E.deal(table, dice(seed), 0, 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, choose(seat.down))
  const actor = () => table.hand!.seats[table.hand!.turn].id
  const play = (id: string, move: E.Move) => {
    expect(actor()).toBe(id)
    E.act(table, id, move)
  }
  for (let i = 0; i < 2; i++) {
    E.nextCard(table)
    while (!table.hand!.due) play(actor(), { k: 'check' })
  }
  E.nextCard(table)
  play('~2', { k: 'check' })
  play('me', { k: 'check' })
  play('~0', { k: 'fold' })
  play('~1', { k: 'raise', to: 2 })
  play('~2', { k: 'fold' })
  expect(actor()).toBe('me')
  return table
}

interface Point {
  x: number
  y: number
}
interface Frame {
  time: number
  deck: Point
  won: Record<string, Point>
  next: boolean
  sameThings: boolean
}
declare global {
  interface Window {
    awardFrames: Frame[]
    stopAwardWatch: boolean
  }
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

for (const size of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 }
]) {
  for (const end of [
    { name: 'showdown', seed: 816, press: 'Call 2', winner: '~1', won: 8 },
    { name: 'fold', seed: 816, press: 'Fold', winner: '~1', won: 4 },
    { name: 'dealer wins', seed: 3, press: 'Call 2', winner: 'me', won: 8 }
  ]) {
    test(
      `end.deck-goes-to-winner: ${end.name}, ${size.width}×${size.height}`,
      { tag: '@finger' },
      async ({ page }, info) => {
        await page.setViewportSize(size)
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        const table = beforeCall(end.seed)
        await page.addInitScript(
          text => localStorage.setItem('solo', text),
          JSON.stringify({ table, wants: null })
        )
        await page.goto('/solo?lang=en')
        await expect(button(page, end.press)).toBeVisible()
        await expect(page.locator('.thing[data-at=deck]').first()).toBeVisible()
        await page.evaluate(() => {
          const things = [...document.querySelectorAll<HTMLElement>('.thing')]
          // The bottom card never loosens when the next deal becomes available.
          const bottom = document.querySelector<HTMLElement>(
            '[data-id=card0][data-at=deck]'
          )!
          const point = (e: Element) => {
            const r = e.getBoundingClientRect()
            return { x: r.x, y: r.y }
          }
          window.awardFrames = []
          window.stopAwardWatch = false
          requestAnimationFrame(function frame(time) {
            const all = [...document.querySelectorAll<HTMLElement>('.thing')]
            window.awardFrames.push({
              time,
              deck: point(bottom),
              won: Object.fromEntries(
                all
                  .filter(e => e.dataset.at === 'won')
                  .map(e => [e.dataset.id!, point(e)])
              ),
              next: [
                ...document.querySelectorAll('.buttons button:enabled')
              ].some(e => e.textContent?.includes('Next hand')),
              sameThings:
                all.length === things.length &&
                all.every((e, i) => e === things[i])
            })
            if (!window.stopAwardWatch) requestAnimationFrame(frame)
          })
        })
        await page.waitForFunction(() => window.awardFrames.length > 0)
        await button(page, end.press).click()
        await expect(button(page, 'Next hand')).toBeVisible({ timeout: 12000 })
        // In practice the winner keeps the deck, but only you start the next hand.
        await expect(page.locator('.label.lit')).toHaveText(
          end.winner === 'me' ? 'You deal' : 'You'
        )
        await expect(page).toHaveTitle('Poker Night (Next hand)')
        await page.waitForFunction(() => window.awardFrames.some(f => f.next))
        const frames = await page.evaluate(() => {
          window.stopAwardWatch = true
          return window.awardFrames
        })
        const result = await kept(page)
        expect(result.dealer).toBe(end.winner)
        expect(result.hand!.over!.gain).toEqual({ [end.winner]: end.won })
        await expect(
          page.getByText(`Won ${end.won}`, { exact: true })
        ).toBeVisible()
        expect(frames.every(f => f.sameThings)).toBe(true)
        const first = frames[0]
        const last = frames.at(-1)!
        const awarded = Object.keys(last.won)
        expect(awarded).toHaveLength(end.won)
        const landed = (frame: Frame) =>
          awarded.every(
            id => frame.won[id] && distance(frame.won[id], last.won[id]) < 1
          )
        const firstAward = frames.findIndex(f => Object.keys(f.won).length > 0)
        const pileLands = frames.findIndex(landed)
        const deckStarts = frames.findIndex(
          f => distance(f.deck, first.deck) > 1
        )
        const deckLands = frames.findIndex(f => distance(f.deck, last.deck) < 1)
        await info.attach('animation frames', {
          body: JSON.stringify({
            firstAward,
            pileLands,
            deckStarts,
            deckLands,
            frames
          }),
          contentType: 'application/json'
        })
        expect(firstAward).toBeGreaterThan(0)
        expect(pileLands).toBeGreaterThan(firstAward)
        expect(frames.slice(0, pileLands).every(f => !f.next)).toBe(true)
        if (end.winner === 'me') {
          expect(deckStarts).toBe(-1)
        } else {
          expect(distance(first.deck, last.deck)).toBeGreaterThan(100)
          expect(
            deckStarts,
            'the deck stays still until the whole award lands'
          ).toBeGreaterThan(pileLands)
          expect(
            deckLands,
            'the same bottom card visibly travels'
          ).toBeGreaterThan(deckStarts)
          expect(frames.slice(0, deckLands).every(f => !f.next)).toBe(true)
        }
      }
    )
  }
}

for (const view of [
  {
    language: 'en',
    tag: '@laptop',
    you: 'You',
    next: 'Next hand',
    title: 'Poker Night'
  },
  {
    language: 'ko',
    tag: '@phone',
    you: '나',
    next: '다음 판',
    title: '포커 한판'
  }
]) {
  test(
    `solo.you-start-next-hand: ${view.language}, after returning to a bot's win`,
    { tag: view.tag },
    async ({ page }, info) => {
      const table = beforeCall(816)
      E.act(table, 'me', { k: 'call' })
      expect(table.dealer).toBe('~1')
      const errors = await openSolo(page, table, `?lang=${view.language}`)
      const next = button(page, view.next)
      const waitsForYou = async () => {
        await expect(next).toBeEnabled()
        await expect(page.locator('.label.lit')).toHaveText(view.you)
        await expect(page).toHaveTitle(`${view.title} (${view.next})`)
        await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
          'href',
          /tab-awaited/
        )
      }
      await waitsForYou()
      await page.clock.runFor(10000)
      expect(await kept(page)).toEqual(table)
      await page.reload()
      await settle(page)
      await waitsForYou()
      const shot = info.outputPath('result.png')
      await page.screenshot({ path: shot })
      await info.attach('result', { path: shot, contentType: 'image/png' })

      await next.click()
      await expect
        .poll(async () => (await kept(page)).hands)
        .toBe(table.hands + 1)
      expect((await kept(page)).dealer).toBe(table.dealer)
      await settle(page)
      await expect(next).toHaveCount(0)
      expect(errors).toEqual([])
    }
  )
}
