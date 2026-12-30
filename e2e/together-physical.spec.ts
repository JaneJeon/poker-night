import { expect, type Page } from '@playwright/test'
import { test, houseAddress } from './room-creation.ts'
import type { OpenRoomView } from '../src/protocol.ts'
import { mine } from './solo.ts'

/** Three independent browsers at the actual local Room, without intercepting its messages. */
test(
  'room: private cards and the same physical chip from the stack to the cloth and paid bet',
  { tag: '@laptop' },
  async ({ browser, baseURL, request }, info) => {
    test.setTimeout(90_000)
    const reply = await request.post('/rooms', {
      headers: { 'x-real-ip': houseAddress() }
    })
    expect(reply.status()).toBe(201)
    const { key } = (await reply.json()) as { key: string }
    const contexts = await Promise.all(
      [
        { width: 1470, height: 800 },
        { width: 402, height: 681 },
        { width: 1490, height: 1040 }
      ].map(viewport =>
        browser.newContext({ baseURL, viewport, locale: 'en-US' })
      )
    )
    const seats: { page: Page; views: OpenRoomView[] }[] = []
    try {
      for (const [i, context] of contexts.entries()) {
        const page = await context.newPage()
        const views: OpenRoomView[] = []
        page.on('websocket', socket =>
          socket.on('framereceived', ({ payload }) => {
            const message = JSON.parse(String(payload)) as OpenRoomView
            if ('got' in message) views.push(message)
          })
        )
        await page.goto(`/t/${key}?lang=en`)
        await page
          .getByRole('textbox')
          .fill(['Fiction Alex', 'Fiction Bina', 'Fiction Cora'][i])
        await page.getByRole('button', { name: 'Sit down' }).click()
        await expect(page.locator('.thing[data-at=stacks]')).toHaveCount(
          32 * (i + 1)
        )
        await page.locator('.things').evaluate(layer => {
          const original = [...layer.children]
          Object.assign(layer, {
            unchanged: () =>
              [...layer.children].every((e, i) => e === original[i])
          })
        })
        seats.push({ page, views })
      }
      for (const { page } of seats)
        await expect(page.locator('.thing[data-at=stacks]')).toHaveCount(96)
      const deal = async () => {
        for (const { page } of seats) {
          const button = page
            .locator('.buttons')
            .getByRole('button', { name: 'Deal' })
          if (await button.isVisible()) {
            await button.click()
            return
          }
        }
        throw new Error('No dealer offered Deal')
      }
      await deal()
      for (const { page, views } of seats) {
        const cards = page.locator(
          '.thing[data-at=hand]:has(.card[data-side=face])'
        )
        await expect(cards).toHaveCount(4)
        const view = views.at(-1)!
        expect(
          view
            .hand!.seats.filter(s => s.id !== view.me)
            .every(s => !s.down || s.down.every(c => c === null))
        ).toBe(true)
        const id = await cards.first().getAttribute('data-id')
        await page.keyboard.press('1')
        await expect(page.locator('.thing[data-at=spots]')).toHaveCount(1)
        const card = await cards.first().boundingBox()
        await page.mouse.click(card!.x + 8, card!.y + 24)
        await expect(page.locator('.thing[data-at=spots]')).toHaveCount(2)
        await page.screenshot({
          path: info.outputPath(`chosen-${page.viewportSize()!.width}.png`)
        })
        await page.getByRole('button', { name: 'Show these two' }).click()
        await expect(
          page.locator(`[data-id="${id}"][data-at=open]`)
        ).toHaveCount(1)
      }
      await expect
        .poll(async () =>
          (
            await Promise.all(
              seats.map(({ page }) =>
                page
                  .locator('.buttons')
                  .getByRole('button', { name: 'Deal' })
                  .isVisible()
              )
            )
          ).some(Boolean)
        )
        .toBe(true)
      await deal()
      await expect
        .poll(async () =>
          (
            await Promise.all(
              seats.map(({ page }) =>
                page.getByRole('button', { name: 'Check' }).isVisible()
              )
            )
          ).some(Boolean)
        )
        .toBe(true)
      const actor = (
        await Promise.all(
          seats.map(async seat =>
            (await seat.page.getByRole('button', { name: 'Check' }).isVisible())
              ? seat
              : null
          )
        )
      ).find(Boolean)!
      const { page, views } = actor
      const view = views.at(-1)!
      const before = view.hand!.seats.find(s => s.id === view.me)!.bet
      const [white] = await mine(page, 'stacks', 'white')
      await page.keyboard.press('ArrowUp')
      const chip = page.locator('.thing[data-at=cloth]')
      await expect(chip).toHaveCount(1)
      const staged = await chip.getAttribute('data-id')
      expect(staged).toBe(white.id)
      expect(views.at(-1)!.hand!.seats.find(s => s.id === view.me)!.bet).toBe(
        before
      )
      await page.screenshot({ path: info.outputPath('staged.png') })
      const bet = page.getByRole('button', { name: /^Bet 1/ })
      await expect(bet).toBeVisible()
      await bet.click()
      await expect(
        page.locator(`.thing[data-id="${staged}"][data-at=bet]`)
      ).toHaveCount(1)
      await expect
        .poll(() => views.at(-1)!.hand!.seats.find(s => s.id === view.me)!.bet)
        .toBe(before + 1)
      await page.screenshot({ path: info.outputPath('paid.png') })
      for (const { page } of seats)
        expect(
          await page
            .locator('.things')
            .evaluate(layer =>
              (layer as unknown as { unchanged: () => boolean }).unchanged()
            )
        ).toBe(true)
    } finally {
      await Promise.all(contexts.map(context => context.close()))
    }
  }
)
