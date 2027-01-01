// Picks every two of the four cards and puts them back. Nothing but the card you pick moves, and nothing leaves the screen.
import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'
import { button } from './buttons.ts'

const FOUR = moments.find(m => m.name === 'Choose two to show')!

// The original layout check used these screen sizes when it caught #22.
const choiceScreens = [
  [440, 728],
  [402, 666],
  [402, 778],
  [375, 553],
  [390, 664],
  [393, 655],
  [430, 739],
  [440, 763],
  [360, 640],
  [1040, 728],
  [1440, 780]
]

for (const [width, height] of choiceScreens)
  for (const lang of ['en', 'ko'])
    test(
      `thing.all-on-screen: all four choice cards fit at rest (${width}x${height} ${lang})`,
      { tag: width > height ? '@laptop' : '@phone' },
      async ({ page }, info) => {
        await page.setViewportSize({ width, height })
        await open(page, FOUR, lang)
        const fan = page.locator('.me .fan')
        const cards = fan.locator('button.card')
        await expect(cards).toHaveCount(4)
        for (const card of await cards.all()) {
          await expect(card).toBeVisible()
          const box = (await card.boundingBox())!
          expect(box.x).toBeGreaterThanOrEqual(0)
          expect(box.y).toBeGreaterThanOrEqual(0)
          expect(box.x + box.width).toBeLessThanOrEqual(width)
          expect(box.y + box.height).toBeLessThanOrEqual(height)
          // Both decks draw the rank and suit first in the top-left corner.
          const cornerIsClear = await card.evaluate(card => {
            const rank = card.querySelector('svg > path:first-child')
            const suit = card.querySelector('svg > use:nth-child(2)')
            if (!rank || !suit) return false
            return [rank, suit].every(sign => {
              const { left, top, width, height } = sign.getBoundingClientRect()
              return (
                width > 0 &&
                height > 0 &&
                document
                  .elementFromPoint(left + width / 2, top + height / 2)
                  ?.closest('button.card') === card
              )
            })
          })
          expect(cornerIsClear, 'rank and suit under the pointer').toBe(true)
        }

        // A layer can hide a card and still let the pointer through. For the
        // reference, bring the fan forward and show only the four faces.
        const clip = await fan.evaluate(hand => {
          const range = document.createRange()
          range.selectNodeContents(hand)
          const { x, y, width, height } = range.getBoundingClientRect()
          return { x, y, width, height }
        })
        const facesOnly = `
          .cloth, .me, .me .hand, .me .fan {
            z-index: 2147483647 !important;
            opacity: 1 !important;
            filter: none !important;
          }
          .me .fan *, :is(.fan, .fan *)::before, :is(.fan, .fan *)::after {
            visibility: hidden !important;
          }
          .me .fan, .me .fan > li, .me .fan button.card,
          .me .fan button.card > svg, .me .fan button.card > svg * {
            visibility: visible !important;
            opacity: 1 !important;
            filter: none !important;
          }
        `
        // The browser can finish painting between shots. Compare a fresh pair
        // in that case, keeping the first mismatch available in the report.
        let saved = false
        const uncovered = async () => {
          const atRest = await page.screenshot({ clip })
          const inFront = await page.screenshot({ clip, style: facesOnly })
          if (atRest.equals(inFront)) return true
          if (!saved) {
            const contentType = 'image/png'
            await info.attach('At rest', { body: atRest, contentType })
            await info.attach('Faces only', { body: inFront, contentType })
            saved = true
          }
          return false
        }
        await expect.poll(uncovered, 'nothing covers the fan').toBe(true)
      }
    )

test(
  'fold.cards-stay-folded: a skipped dealer can deal with folded cards',
  { tag: ['@phone', '@laptop'] },
  async ({ page }) => {
    const room = new Room(undefined, 1e9)
    const table = room.t
    for (const id of ['me', 'mom', 'dad']) {
      E.sit(table, id, id)
      room.playerOf[id] = id
      room.heard[`${id} 1`] = room.now
    }
    E.deal(table, () => 0, room.now, 'me', ['me', 'mom', 'dad'])
    let publish!: () => void
    let deals = 0
    await page.routeWebSocket(/\/ws\//, ws => {
      publish = () => ws.send(JSON.stringify(room.view('me')))
      ws.onMessage(raw => {
        const message = JSON.parse(String(raw)) as {
          t: string
          v?: number
          i?: string
        }
        if (message.t === 'hi') ws.send('{"hi":1}')
        if (message.t === 'deal') {
          room.take('me', message)
          deals++
          publish()
        }
      })
      publish()
    })
    await page.clock.install()
    await page.goto('/t/dev?lang=en')
    await settle(page)
    await expect(page.locator('.me .fan [data-do=mark]')).toHaveCount(4)

    const hand = table.hand!
    // The last player to choose is also the dealer. Skipping them makes Deal
    // legal immediately, but the face-down pile has to reach the cloth first.
    for (const seat of hand.seats.filter(seat => seat.id !== 'me'))
      room.take(seat.id, {
        t: 'pick',
        no: hand.no,
        cards: seat.down.slice(0, 2)
      })
    publish()
    await settle(page)
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200))
    delete room.heard['me 1']
    room.heard.me = room.now - 5000
    room.take('dad', { t: 'skip', id: 'me', no: hand.no, n: hand.n })
    room.heard['me 1'] = room.now
    expect(room.view('me')).toMatchObject({ deal: true, options: null })
    publish()
    const pile = page.locator('.me .folded-hand')
    await expect(pile).toBeAttached()
    await expect(page.locator('.bar')).toHaveClass(/\bwait\b/)
    await settle(page)
    await page.clock.resume()
    await expect(pile.locator('.back')).toBeVisible()
    await expect(pile.locator('.did')).toHaveText('Folded')
    await expect(
      page.locator('.me .hand .card:not(.back), .me .hand button')
    ).toHaveCount(0)

    await expect(page.locator('.bar button')).toHaveCount(1)
    await button(page, 'Deal').click()
    await settle(page)
    expect(deals).toBe(1)
    expect(table.hand!.street).toBe(1)
    await expect(pile.locator('.back')).toBeVisible()
    await expect(pile.locator('.did')).toHaveText('Folded')

    // The pile survives the result and goes back to the deck on the next deal.
    const actor = hand.seats[hand.turn].id
    room.take(actor, { t: 'act', no: hand.no, n: hand.n, move: { k: 'fold' } })
    publish()
    await settle(page)
    // Let the result finish before the winner can start the next hand.
    await settle(page)
    await expect(pile.locator('.back')).toBeVisible()
    const winner = table.dealer!
    room.take(winner, { t: 'deal', v: table.v })
    publish()
    await settle(page)
    await settle(page)
    await expect(pile).toHaveCount(0)
    await expect(page.locator('.me .fan [data-do=mark]')).toHaveCount(4)
  }
)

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
