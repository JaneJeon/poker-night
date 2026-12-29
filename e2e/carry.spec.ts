// Every chip is drawn in one place, while you carry some and while they fly.
import { expect, test, type Page } from '@playwright/test'
import { moments, type Moment } from './moments.ts'
import type { View } from './situations/questions.ts'
import { open } from './table.ts'

declare global {
  interface Window {
    shownTwice?: number
  }
}

// Somebody has raised, so it's your turn again, and two whites of yours already lie there as your bet.
function yourSecondTurn(): Moment {
  const moment = moments.find(m => m.name === 'Your turn, 4 to call')!
  const view = structuredClone(moment.view) as View
  if (view.sealed || !view.hand) throw new Error('there is no hand')
  const seat = view.hand.seats.find(({ id }) => id === view.me)!
  const me = view.players.find(({ id }) => id === view.me)!
  Object.assign(seat, { bet: 2, put: [0, 0, 2] })
  me.has[2] -= 2
  me.chips -= 2
  view.hand.pot[2] += 2
  view.options!.call -= 2
  return { ...moment, view }
}

const betChips = (page: Page) =>
  page
    .locator('[data-side=me] g.c')
    .evaluateAll(chips => chips.filter(chip => !chip.closest('.ghost')).length)

// A browser may draw a frame just before a movement starts. So the moment a chip takes off, every movement is put back to then, and the
// chips that show at their goal as well are counted.
const countAtTakeOff = (page: Page) =>
  page.evaluate(() => {
    new MutationObserver((_, observer) => {
      const flying = [
        ...document.querySelectorAll<HTMLElement>('[data-fly]')
      ].map(chip => chip.dataset.fly)
      if (!flying.length) return
      observer.disconnect()
      for (const movement of document.getAnimations()) {
        movement.pause()
        movement.currentTime = -1
      }
      const isShownAtGoal = (id?: string) => {
        const chip = document.querySelector(`#app g.c[data-id="${id}"]`)!
        return +getComputedStyle(chip).opacity > 0
      }
      window.shownTwice = flying.filter(isShownAtGoal).length
    }).observe(document.getElementById('air')!, { childList: true })
  })

test(
  'every chip is drawn in one place',
  { tag: ['@phone', '@laptop', '@firefox'] },
  async ({ page }) => {
    await open(page, yourSecondTurn(), 'en')
    const stack = (await page.locator('.slot[data-col=w0]').boundingBox())!
    const x = stack.x + stack.width / 2
    const y = stack.y + stack.height / 3

    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 160, { steps: 6 })
    expect(await betChips(page), 'your bet while you carry others').toBe(2)

    await countAtTakeOff(page)
    await page.mouse.up()
    await page.waitForFunction(() => window.shownTwice !== undefined)
    const twice = await page.evaluate(() => window.shownTwice)
    expect(twice, 'chips at their goal and in the air').toBe(0)
  }
)
