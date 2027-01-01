import { expect, test } from '@playwright/test'
import { finishedForReturn } from './return-fixture.ts'
import { button } from './solo.ts'

interface ReturnFrame {
  returned: number
  gathered: boolean
  separated: boolean
  joined: boolean
  dealt: number
  deckOrder: string[]
  sameCards: boolean
  canAct: boolean
}

declare global {
  interface Window {
    returnWatch: { frames: ReturnFrame[]; done: boolean }
  }
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(
    `card.returns-separately: the old cards join the deck before the next deal (${reducedMotion})`,
    { tag: ['@phone', '@laptop'] },
    async ({ page }, info) => {
      // The winner (and deck holder) is you in one case, and a bot in the other.
      const table = finishedForReturn(reducedMotion === 'reduce' ? 2 : 1)
      await page.emulateMedia({ reducedMotion })
      await page.addInitScript(
        text => localStorage.setItem('react-solo', text),
        JSON.stringify({ table, wants: null })
      )
      await page.goto('/solo?lang=en')
      await expect(button(page, 'Next hand')).toBeEnabled()
      await expect(page.locator('.thing[data-id^="card"]')).toHaveCount(52)
      // On a slow display, movement can still be under way when the
      // model's nominal 420 ms trip has ended.
      const slow =
        info.project.name === 'laptop' && reducedMotion === 'no-preference'
      if (slow)
        await page.addStyleTag({
          content:
            '.thing[data-at="return"] { transition-duration: 980ms !important; }'
        })
      const initial = await page.evaluate(() => {
        const all = [
          ...document.querySelectorAll<HTMLElement>('.thing[data-id^="card"]')
        ]
        const at = (place: string) => all.filter(c => c.dataset.at === place)
        const ordered = (cards: HTMLElement[]) =>
          [...cards]
            .sort(
              (a, b) =>
                Number(getComputedStyle(a).zIndex) -
                Number(getComputedStyle(b).zIndex)
            )
            .map(c => c.dataset.id!)
        const deck = at('deck')
        const bottom = [...deck]
          .sort(
            (a, b) =>
              Number(getComputedStyle(a).zIndex) -
              Number(getComputedStyle(b).zIndex)
          )[0]
          .getBoundingClientRect()
        const old = all.filter(c => c.dataset.at !== 'deck')
        const state = { frames: [] as ReturnFrame[], done: false }
        window.returnWatch = state
        requestAnimationFrame(function frame() {
          const now = [
            ...document.querySelectorAll<HTMLElement>('.thing[data-id^="card"]')
          ]
          const returned = at('return')
          const deck = at('deck')
          const pile = returned.map(c => c.getBoundingClientRect())
          const pack = deck.map(c => c.getBoundingClientRect())
          const apart = (a: DOMRect, b: DOMRect) =>
            a.right < b.left ||
            a.left > b.right ||
            a.bottom < b.top ||
            a.top > b.bottom
          const backUp = (c: HTMLElement) => {
            const side = c.querySelector('.card > .back')
            return (
              c.querySelector('.card')?.getAttribute('data-side') === 'back' &&
              !!side &&
              getComputedStyle(side).visibility === 'visible'
            )
          }
          const byDeck = (r: DOMRect) =>
            r.width < r.height &&
            Math.abs(r.x + r.width / 2 - bottom.x - bottom.width / 2) <
              bottom.width * 0.4 &&
            Math.abs(r.y + r.height / 2 - bottom.y - bottom.height / 2) <
              bottom.width * 0.4
          state.frames.push({
            returned: returned.length,
            gathered:
              returned.length === old.length &&
              returned.every(c => !c.dataset.returning && backUp(c)) &&
              pile.every(r => r.width > r.height) &&
              returned.every(
                c => !c.getAnimations().some(a => a.playState === 'running')
              ),
            separated: pile.every(r => pack.every(d => apart(r, d))),
            joined:
              deck.length === 52 &&
              deck.every(c => !c.dataset.returning && backUp(c)) &&
              pack.every(byDeck) &&
              deck.every(
                c => !c.getAnimations().some(a => a.playState === 'running')
              ),
            dealt: at('hand').length,
            deckOrder: ordered(deck),
            sameCards:
              now.length === all.length && now.every((c, i) => c === all[i]),
            canAct: !!document.querySelector('.buttons button:enabled')
          })
          if (!state.done) requestAnimationFrame(frame)
        })
        return {
          count: old.length,
          deckOrder: [...ordered(deck), ...old.map(c => c.dataset.id!)]
        }
      })
      await page.waitForFunction(() => window.returnWatch.frames.length > 0)
      if (info.project.name === 'phone') await button(page, 'Next hand').tap()
      else await button(page, 'Next hand').click()
      await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
      const frames = await page.evaluate(() => {
        window.returnWatch.done = true
        return window.returnWatch.frames
      })
      await info.attach('card return frames', {
        body: JSON.stringify(frames),
        contentType: 'application/json'
      })
      expect(initial.count).toBe(25)
      expect(frames.every(f => f.sameCards)).toBe(true)
      const gathered = frames.findIndex(f => f.gathered)
      const joined = frames.findIndex(f => f.joined)
      const dealt = frames.findIndex(f => f.dealt > 0)
      expect(gathered).toBeGreaterThan(0)
      expect(frames[gathered].separated).toBe(true)
      expect(joined).toBeGreaterThan(gathered)
      expect(frames[joined].deckOrder).toEqual(initial.deckOrder)
      expect(dealt).toBeGreaterThan(joined)
      expect(frames.slice(gathered, dealt).every(f => !f.canAct)).toBe(true)
      await expect(page.locator('.thing[data-at="return"]')).toHaveCount(0)
      // The bots are free to pick while Playwright attaches the trace.
      // Count cards on the actual first frame of the new deal.
      expect(frames[dealt].dealt).toBe(16)
      expect(frames[dealt].returned).toBe(0)
      expect(frames[dealt].deckOrder).toHaveLength(36)
    }
  )
}
