import { expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'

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
    await pressNewRoom(page, button(page, 'New room'))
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

test('arrow keys lay out and return one white while it is yours to bet @laptop', async ({
  page,
  browser
}, info) => {
  test.setTimeout(60_000)
  const second = await browser.newContext({ locale: 'en-US' })
  const other = await second.newPage()
  const pages = [page, other]
  const whites = '.thing[data-at="cloth"][data-id^="white"]'
  const paid = '.thing[data-at="bet"]'
  let pause: Page | undefined
  let send: (() => void) | undefined
  for (const seat of pages)
    await seat.routeWebSocket(/\/socket\.io\//, socket => {
      const server = socket.connectToServer()
      socket.onMessage(payload => {
        if (
          pause === seat &&
          typeof payload === 'string' &&
          /^42\d*\["say",\{"t":"act"/.test(payload)
        ) {
          send = () => server.send(payload)
        } else server.send(payload)
      })
    })
  try {
    await page.goto('/new')
    await pressNewRoom(page, button(page, 'New room'))
    await page.waitForURL(/\/new\/t\//)
    await sit(page, 'First')
    await other.goto(page.url())
    await sit(other, 'Second')
    await button(page, 'Deal').click()
    await choose(page, true)
    await choose(other, true)
    await button(page, 'Deal').click()
    const actor = await Promise.any(
      pages.map(async p => {
        await button(p, 'Check').waitFor({ timeout: 15000 })
        return p
      })
    )
    const waiting = actor === page ? other : page
    const beforePaid = await actor.locator(paid).count()
    await waiting.keyboard.press('ArrowUp')
    await expect(waiting.locator(whites)).toHaveCount(0)
    await actor.keyboard.press('ArrowUp')
    await expect(actor.locator(whites)).toHaveCount(1)
    await expect(button(actor, 'Bet 1')).toBeVisible()
    const id = await actor.locator(whites).getAttribute('data-id')
    const stock = actor.locator(`.thing[data-id="${id}"][data-at="stacks"]`)
    await actor.keyboard.press('ArrowDown')
    await expect(actor.locator(whites)).toHaveCount(0)
    await expect(stock).toHaveCount(1)
    await expect(button(actor, 'Check')).toBeVisible()

    await expect
      .poll(() => stock.evaluate(e => e.getAnimations().length))
      .toBe(0)

    const chip = await stock.evaluate(e => {
      const r = e.getBoundingClientRect()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    })
    await actor.mouse.move(chip.x, chip.y)
    await actor.mouse.down()
    await actor.mouse.move(chip.x + 15, chip.y - 30)
    await expect(actor.locator('.thing[data-at="fingers"]')).toHaveCount(1)
    await actor.keyboard.press('ArrowUp')
    await actor.keyboard.press('ArrowDown')
    await expect(actor.locator(whites)).toHaveCount(0)
    await expect(actor.locator('.thing[data-at="fingers"]')).toHaveCount(1)
    await actor.mouse.move(chip.x, chip.y)
    await actor.mouse.up()
    await expect(actor.locator('.thing[data-at="fingers"]')).toHaveCount(0)
    await expect(stock).toHaveCount(1)

    for (let n = 1; n <= 4; n++) {
      await actor.keyboard.press('ArrowUp')
      await expect(actor.locator(whites)).toHaveCount(n)
    }
    // The house limit at the opening cannot be exceeded with a key either.
    await actor.keyboard.press('ArrowUp')
    await expect(actor.locator(whites)).toHaveCount(4)
    await actor.keyboard.press('ArrowDown')
    await expect(actor.locator(whites)).toHaveCount(3)
    await expect(actor.locator(paid)).toHaveCount(beforePaid)
    await expect(waiting.locator(paid)).toHaveCount(beforePaid)
    await button(actor, 'Bet 3').waitFor()
    await actor.screenshot({ path: info.outputPath('three-unsaid.png') })
    pause = actor
    await button(actor, 'Bet 3').click()
    await expect.poll(() => !!send).toBe(true)
    await actor.keyboard.press('ArrowUp')
    await actor.keyboard.press('ArrowDown')
    await expect(actor.locator(whites)).toHaveCount(3)
    pause = undefined
    send!()

    await expect(button(waiting, 'Call 3')).toBeVisible()
    await actor.keyboard.press('ArrowUp')
    await expect(actor.locator(whites)).toHaveCount(0)
    await waiting.keyboard.press('ArrowUp')
    await expect(waiting.locator(whites)).toHaveCount(1)
    await expect(button(waiting, 'Call 3')).toBeVisible()
    await waiting.screenshot({ path: info.outputPath('one-of-three.png') })
    await waiting.keyboard.press('ArrowDown')
    await expect(waiting.locator(whites)).toHaveCount(0)
    await expect(button(waiting, 'Call 3')).toBeVisible()
  } finally {
    await second.close()
  }
})
