import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
async function sit(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, 'Sit down').click()
  await expect(page.locator('main.cloth')).toBeVisible()
}
async function choose(page: Page, keyboard = false) {
  for (let i = 0; i < 2; i++) {
    await expect(
      page.locator('.lit').filter({ hasText: /^Pick two$/ })
    ).toBeVisible()
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.thing[data-at="hand"]')].some(
        e => e.getBoundingClientRect().y > innerHeight / 2
      )
    )
    await expect
      .poll(async () => page.locator('.thing[data-at="spots"]').count())
      .toBe(i)
    if (keyboard) {
      await page.keyboard.press(String(i + 1))
      await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(i + 1)
      continue
    }
    const card = await page.evaluate(
      () =>
        [...document.querySelectorAll('.thing[data-at="hand"]')]
          .map(e => {
            const r = e.getBoundingClientRect()
            return {
              x: r.x + r.width * 0.75,
              y: r.y + r.height * 0.45,
              z: +getComputedStyle(e).zIndex
            }
          })
          .filter(r => r.y > innerHeight / 2)
          .sort((a, b) => b.z - a.z)[0]
    )
    await page.mouse.click(card.x, card.y)
    await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(i + 1)
  }
  if (keyboard) await page.keyboard.press('Space')
  else await button(page, 'Show these two').click()
}
async function checkNext(pages: Page[]) {
  const next = await Promise.any(
    pages.map(async page => {
      await button(page, 'Check').waitFor({ timeout: 15000 })
      return page
    })
  )
  await button(next, 'Check').click()
  await expect(button(next, 'Check')).not.toBeVisible()
}

test('the built React preview can make a room, play a hand in two browsers and reload at the same seat @phone', async ({
  page,
  browser
}) => {
  test.setTimeout(90_000)
  const other = await browser.newContext({
    viewport: { width: 1470, height: 800 },
    locale: 'en-US'
  })
  const laptop = await other.newPage()
  const errors: string[] = []
  for (const p of [page, laptop]) p.on('pageerror', e => errors.push(e.message))
  try {
    await page.goto('/new')
    await button(page, 'New room').click()
    await page.waitForURL(/\/new\/t\//)
    await sit(page, 'Player One')
    await expect(button(page, 'Send the link')).toBeVisible()
    await expect(page.locator('[data-free-place]')).toHaveCount(3)
    await laptop.goto(page.url())
    await expect(laptop.getByText('Player One', { exact: true })).toBeVisible()
    await sit(laptop, 'Player Two')
    await expect(page.locator('[data-free-place]')).toHaveCount(2)
    await expect(laptop.locator('[data-free-place]')).toHaveCount(2)
    await button(page, 'Deal').waitFor()
    await page.keyboard.press('Space')
    await expect(page.locator('[data-free-place]')).toHaveCount(0)
    await expect
      .poll(() => page.locator('.thing[data-at="hand"]').count())
      .toBe(8)
    await expect
      .poll(() => laptop.locator('.thing[data-at="hand"]').count())
      .toBe(8)
    // Wait for the physical cards to land before taking them from their places.
    await expect(
      page.locator('.lit').getByText('Pick two', { exact: true })
    ).toBeVisible()
    await expect(
      laptop.locator('.lit').getByText('Pick two', { exact: true })
    ).toBeVisible()
    await choose(page)
    await choose(laptop, true)
    for (let round = 0; round < 3; round++) {
      await button(page, 'Deal').click()
      await checkNext([page, laptop])
      await checkNext([page, laptop])
    }
    await expect(page.getByText(/^Won \d+$/)).toBeVisible({ timeout: 15000 })
    await expect(laptop.getByText(/^Won \d+$/)).toBeVisible()
    const won = await page.getByText(/^Won \d+$/).innerText()
    await page.reload()
    await expect(page.getByText(won, { exact: true })).toBeVisible()
    await expect(page.getByText('Player Two', { exact: true })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Your name' })).toHaveCount(
      0
    )
    expect(errors).toEqual([])
    await laptop.goto('/')
    await expect(laptop.locator('#air')).toBeAttached() // the legacy entry is still served
  } finally {
    await other.close()
  }
})
