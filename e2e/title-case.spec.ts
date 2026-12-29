import { expect, test } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { ROOMS_PER_HOUR } from '../src/store.ts'
import { hand, middle } from './hand.ts'

test(
  'title.case-can-be-touched: the same chip comes out and goes back',
  { tag: ['@finger', '@laptop'] },
  async ({ page, isMobile }) => {
    const requests: string[] = []
    page.on('request', request => {
      if (request.method() !== 'GET') requests.push(request.method())
    })
    await page.goto('/new')
    const row = page.locator('[data-case-row]').nth(3)
    const chip = row.locator('[data-case-item]')
    const held = page.locator('[data-case-held]')
    const item = await chip.elementHandle()
    const before = (await chip.boundingBox())!
    const start = await middle(chip)
    const pointer = await hand(page, isMobile)
    const solo = page.getByRole('button', {
      name: 'Single player',
      exact: true
    })
    const over = await middle(solo)

    await pointer.down(start)
    await pointer.move({ x: over.x - 25, y: over.y - 25 })
    await expect(held).toHaveCount(1)
    await expect(chip).toHaveCount(0)
    await expect(page.locator('[data-case-item]')).toHaveCount(7)
    expect(await item.evaluate(e => e.hasAttribute('data-case-held'))).toBe(
      true
    )
    await expect(row.locator('[data-case-face]')).toBeVisible()
    await expect
      .poll(async () =>
        Math.abs(
          (await held.boundingBox())!.x - before.x - (over.x - 25 - start.x)
        )
      )
      .toBeLessThan(2)
    const first = (await held.boundingBox())!
    await pointer.move(over)
    await expect
      .poll(async () => (await held.boundingBox())!.x - first.x)
      .toBeCloseTo(25, 0)
    await expect
      .poll(async () => (await held.boundingBox())!.y - first.y)
      .toBeCloseTo(25, 0)
    await pointer.up()
    await expect(held).toHaveCount(0)
    await expect(chip).toHaveCount(1)
    expect(await chip.boundingBox()).toEqual(before)
    expect(
      await item.evaluate(e => e.parentElement!.hasAttribute('data-case-row'))
    ).toBe(true)
    await expect(row.locator('[data-case-face]')).toBeHidden()
    expect(requests).toEqual([])
    expect(new URL(page.url()).pathname).toBe('/new')

    if (isMobile) {
      const finger = await page.context().newCDPSession(page)
      await finger.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [start]
      })
      await expect(held).toHaveCount(1)
      await finger.send('Input.dispatchTouchEvent', {
        type: 'touchCancel',
        touchPoints: []
      })
      await expect(held).toHaveCount(0)
      expect(await chip.boundingBox()).toEqual(before)
      await finger.detach()
    }

    const deck = page.locator('[data-case-item="deck"]')
    const deckBefore = (await deck.boundingBox())!
    const deckItem = await deck.elementHandle()
    const deckStart = await middle(deck)
    await pointer.down(deckStart)
    await pointer.move({ x: deckStart.x + 50, y: deckStart.y + 50 })
    await expect(held).toHaveAttribute('data-case-item', 'deck')
    await expect
      .poll(async () => (await held.boundingBox())!.x - deckBefore.x)
      .toBeCloseTo(50, 0)
    expect(await deckItem.evaluate(e => e.hasAttribute('data-case-held'))).toBe(
      true
    )
    await pointer.up()
    await expect(held).toHaveCount(0)
    expect(await deck.boundingBox()).toEqual(deckBefore)
    expect(requests).toEqual([])

    await solo.click()
    await page.waitForURL('**/new/solo')
    await page.goBack()
    await page.waitForURL('**/new')
    await expect(page.locator('[data-case-item]')).toHaveCount(7)
    await page.getByRole('button', { name: 'New room', exact: true }).click()
    await page.waitForURL('**/new/t/*')
    await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible()
  }
)

test('the title explains a house’s room limit and a new room remains available to another house @laptop', async ({
  page
}) => {
  const house = () => {
    const bits = randomBytes(4).toString('hex')
    return `2001:db8:${bits.slice(0, 4)}:${bits.slice(4)}::1`
  }
  const first = house()
  await page.context().setExtraHTTPHeaders({ 'x-real-ip': first })
  for (let i = 0; i < ROOMS_PER_HOUR; i++) {
    const made = await page.request.post('/rooms', {
      headers: { 'x-real-ip': first }
    })
    expect(made.status()).toBe(201)
  }

  await page.goto('/new')
  const newRoom = page.getByRole('button', { name: 'New room', exact: true })
  const reply = page.waitForResponse(
    r => r.url().endsWith('/rooms') && r.request().method() === 'POST'
  )
  await newRoom.click()
  const refused = await reply
  expect(refused.status()).toBe(429)
  expect(await refused.json()).toEqual({ no: 'many' })
  await expect(page.getByRole('alert')).toHaveText(
    'That’s a lot of new rooms. Try again in an hour.'
  )
  await expect(newRoom).toBeEnabled()
  await expect(page).toHaveURL(/\/new$/)

  await page.context().setExtraHTTPHeaders({ 'x-real-ip': house() })
  const allowed = page.waitForResponse(
    r => r.url().endsWith('/rooms') && r.request().method() === 'POST'
  )
  await newRoom.click()
  expect((await allowed).status()).toBe(201)
  await expect(page).toHaveURL(/\/new\/t\//)
})
