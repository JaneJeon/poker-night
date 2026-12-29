// Picks every two of the four cards and puts them back. Nothing but the card you pick moves, and nothing leaves the screen.
import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'

const FOUR = moments.find(m => m.name === 'Choose two to show')!

// Each test has three complete pick-and-return cycles. The two batches cover
// all six pairs without making the whole action matrix share one test timeout.
const pairs = [
  [
    [0, 1],
    [0, 2],
    [0, 3]
  ],
  [
    [1, 2],
    [1, 3],
    [2, 3]
  ]
] as const

for (const batch of pairs)
  test(
    `cards stay where they are while you pick two (${batch.map(([a, b]) => `${a + 1}+${b + 1}`).join(', ')})`,
    {
      tag: ['@phone', '@laptop']
    },
    async ({ page, viewport }) => {
      await open(page, FOUR, 'en')
      const places = () =>
        page.evaluate(() =>
          [
            ...document.querySelectorAll<HTMLButtonElement>(
              '.me [data-do=mark]'
            )
          ].map(card => {
            const { left, top, right } = card.getBoundingClientRect()
            return {
              id: card.dataset.arg!,
              key: card.closest('li')!.dataset.k,
              place: card.closest('.fan')
                ? 'fan'
                : card.closest('.pub')
                  ? 'spot'
                  : null,
              pressed: card.getAttribute('aria-pressed'),
              enabled: !card.disabled,
              left,
              top,
              right
            }
          })
        )
      const initial = await places()
      expect(initial).toHaveLength(4)
      const start = Object.fromEntries(initial.map(card => [card.id, card]))
      const cards = Object.keys(start)
      expect(cards).toHaveLength(4)
      for (const card of initial) {
        expect(card.key).toBeTruthy()
        expect(card.place).toBe('fan')
        expect(card.pressed).toBe('false')
      }
      let previous = start
      const chosen = new Set<string>()

      const distance = (
        a: { left: number; top: number },
        b: { left: number; top: number }
      ) => Math.hypot(a.left - b.left, a.top - b.top)

      const expectPlaces = async (picked: string, inFlight: boolean) => {
        const now = await places()
        expect(now.map(card => card.id).sort()).toEqual([...cards].sort())
        for (const card of now) {
          const selected = chosen.has(card.id)
          expect(card.key, `card ${card.id} identity`).toBe(start[card.id].key)
          expect(card.place, `card ${card.id} place`).toBe(
            selected ? 'spot' : 'fan'
          )
          expect(card.pressed, `card ${card.id} selection`).toBe(
            String(selected)
          )
          const moved = distance(card, previous[card.id])
          if (card.id !== picked)
            expect(moved, `card ${card.id} moved`).toBeLessThanOrEqual(0.5)
          else if (inFlight) continue
          else
            expect(moved, `card ${card.id} did not move`).toBeGreaterThan(0.5)

          if (card.place === 'fan')
            expect(
              distance(card, start[card.id]),
              `card ${card.id} returned to its place`
            ).toBeLessThanOrEqual(0.5)
          expect(card.left, `card ${card.id}`).toBeGreaterThanOrEqual(0)
          expect(card.right, `card ${card.id}`).toBeLessThanOrEqual(
            viewport!.width
          )
          if (!inFlight)
            expect(card.enabled, `card ${card.id} is ready`).toBe(true)
        }
        return Object.fromEntries(now.map(card => [card.id, card]))
      }
      // Putting both back in the same order leaves each of them picked alone once.
      for (const [a, b] of batch) {
        const first = cards[a]
        const second = cards[b]
        await test.step(`pick and return cards ${first} and ${second}`, async () => {
          for (const card of [first, second, first, second]) {
            await page.locator(`.me [data-do=mark][data-arg="${card}"]`).click()
            if (chosen.has(card)) chosen.delete(card)
            else chosen.add(card)
            await page.mouse.move(0, 0) // a mouse that stays lifts the card it's on
            await expectPlaces(card, true)
            await settle(page)
            previous = await expectPlaces(card, false)
          }
        })
      }
    }
  )
