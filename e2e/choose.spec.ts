// Picks every two of the four cards and puts them back. Nothing but the card you pick moves, and nothing leaves the screen.
import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'

const FOUR = moments.find(m => m.name === 'Choose two to show')!

test(
  'cards stay where they are while you pick two',
  {
    tag: ['@phone', '@laptop']
  },
  async ({ page, viewport }) => {
    await open(page, FOUR, 'en')
    const places = () =>
      page.evaluate(() =>
        Object.fromEntries(
          [
            ...document.querySelectorAll<HTMLElement>('.fan [data-do=mark]')
          ].map(card => {
            const { left, top, right } = card.getBoundingClientRect()
            return [card.dataset.arg!, { left, top, right }]
          })
        )
      )
    const start = await places()
    const cards = Object.keys(start)
    expect(cards).toHaveLength(4)

    const expectTheRestToStay = async (picked?: string) => {
      for (const [card, now] of Object.entries(await places())) {
        if (card === picked) continue
        const { left, top } = start[card]
        const moved = Math.hypot(now.left - left, now.top - top)
        expect(moved, `card ${card} moved`).toBeLessThanOrEqual(0.5)
        expect(now.left, `card ${card}`).toBeGreaterThanOrEqual(0)
        expect(now.right, `card ${card}`).toBeLessThanOrEqual(viewport!.width)
      }
    }
    // Putting both back in the same order leaves each of them picked alone once.
    for (const [i, first] of cards.entries())
      for (const second of cards.slice(i + 1))
        for (const card of [first, second, first, second]) {
          await page.locator(`.me [data-do=mark][data-arg="${card}"]`).click()
          await page.mouse.move(0, 0) // a mouse that stays lifts the card it's on
          await expectTheRestToStay(card)
          await settle(page)
          await expectTheRestToStay()
        }
  }
)
