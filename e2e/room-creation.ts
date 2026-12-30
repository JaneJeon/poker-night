import { randomBytes } from 'node:crypto'
import { expect, test as base, type Page } from '@playwright/test'

/** Independent fictional households use the same address header as the host. */
export function houseAddress() {
  const bits = randomBytes(6).toString('hex')
  return `fd00:${bits.slice(0, 4)}:${bits.slice(4, 8)}:${bits.slice(8)}::1`
}

export const test = base.extend({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use) => {
    await use({ ...extraHTTPHeaders, 'x-real-ip': houseAddress() })
  }
})

/** The real creation request must succeed before a test expects the new room. */
export async function pressNewRoom(page: Page) {
  const reply = page.waitForResponse(
    r =>
      new URL(r.url()).pathname === '/rooms' && r.request().method() === 'POST'
  )
  await page.getByRole('button', { name: /^(New room|방 만들기)$/ }).click()
  const made = await reply
  const status = made.status()
  expect(
    status,
    status === 201 ? undefined : `Creating a room: ${await made.text()}`
  ).toBe(201)
}

/** Exercise copied-link feedback on a device without the native share sheet. */
export async function withoutShare(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined })
  })
  return page
}
