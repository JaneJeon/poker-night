// Picks every two of the four cards and puts them back. Nothing but the card you pick moves, and nothing leaves the screen.
import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'
import { button } from './buttons.ts'
import { hand, middle } from './hand.ts'

const FOUR = moments.find(m => m.name === 'Choose two to show')!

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

test(
  'pick.card-under-finger: drag only the held card to a free spot or back to its own place',
  { tag: ['@laptop', '@firefox', '@finger'] },
  async ({ page, isMobile }) => {
    await open(page, FOUR, 'en')
    const pointer = await hand(page, !!isMobile)
    const cards = page.locator('.me [data-do=mark]')
    const fan = page.locator('.me .fan [data-do=mark]')
    const ids = await fan.evaluateAll(cards =>
      cards.map(card => (card as HTMLElement).dataset.arg!)
    )
    const card = (id: string) => cards.and(page.locator(`[data-arg="${id}"]`))
    const places = () => Promise.all(ids.map(id => middle(card(id))))
    const same = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(1)
    }
    const initial = await places()
    const held = card(ids[0])
    const occupied = card(ids[1])
    // Hold the first place with the second card. Dragging over it must leave it alone.
    await occupied.click()
    await page.mouse.move(0, 0)
    await settle(page)
    const before = await places()
    const free = page.locator('.me .pub .gap')
    const goal = await middle(free)
    const begin = async () => {
      const at = await middle(held)
      if (!isMobile) {
        await page.mouse.move(at.x, at.y)
        await settle(page)
      }
      const start = await middle(held)
      await pointer.down(start)
      return start
    }
    const carry = async (to: { x: number; y: number }) => {
      await pointer.move(to)
      await expect(page.locator('.me .cards li.drag')).toHaveCount(1)
      const now = await places()
      same(now[0], to)
      for (let i = 1; i < ids.length; i++) same(now[i], before[i])
    }
    const release = async () => {
      await pointer.up()
      await page.mouse.move(0, 0)
      await settle(page)
    }
    // A sideways drag follows without changing the other cards.
    const start = await begin()
    await carry({ x: start.x + 25, y: start.y - 5 })
    // At the height of a spot but well to its left, it must not be offered.
    await carry({ x: 12, y: goal.y })
    await expect(page.locator('.me .pub .here')).toHaveCount(0)
    await release()
    same((await places())[0], initial[0])
    await expect(fan).toHaveCount(3)
    // The filled spot also must not answer or move its card.
    await begin()
    await carry(before[1])
    await expect(page.locator('.me .pub .here')).toHaveCount(0)
    await release()
    same((await places())[0], initial[0])
    // The empty spot answers, and the card lands there.
    await begin()
    await carry(goal)
    await expect(free).toHaveClass(/\bhere\b/)
    await release()
    await expect(page.locator('.me .pub .sel')).toHaveCount(2)
    same((await places())[1], before[1])
    // Taking it back restores its exact place in the fan.
    await begin()
    await carry({ x: 12, y: goal.y })
    await release()
    for (const [i, at] of (await places()).entries())
      same(at, i === 0 ? initial[0] : before[i])
    await expect(page.locator('.me .pub .sel')).toHaveCount(1)
  }
)
