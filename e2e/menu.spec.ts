// The three lines and the sheet they open, with one table that never changes behind them.
import { expect, test, type Page } from '@playwright/test'
import { hand, middle } from './hand.ts'
import { moments } from './moments.ts'
import { houseAddress } from './room-creation.ts'

const turn = moments.find(m => m.name === 'Your turn, 4 to call')!
const tag = ['@phone', '@laptop', '@firefox', '@finger']

async function table(page: Page) {
  const asked: string[] = []
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(text => {
      const { t } = JSON.parse(String(text)) as { t: string }
      if (t === 'hi') ws.send('{"hi":1}')
      else if (t !== 'hold' && t !== 'look') asked.push(t)
    })
    ws.send(JSON.stringify({ ...(turn.view as object), needed: true }))
  })
  await page.goto('/t/dev?lang=en')
  const lines = page.getByRole('button', { name: 'Menu' })
  await expect(lines).toBeVisible()
  await page.waitForTimeout(600) // the bet buttons take no press right after they appear
  return { asked, lines, menu: page.getByRole('dialog', { name: 'Menu' }) }
}

test(
  'the lines open the menu, and Close, Escape and Back put it away',
  {
    tag
  },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    const before = page.url()
    for (const putAway of [
      () => menu.getByRole('button', { name: 'Close' }).click(),
      () => page.keyboard.press('Escape'),
      () => page.evaluate(() => history.back())
    ]) {
      await lines.click()
      await expect(menu).toBeVisible()
      await putAway()
      await expect(menu).toHaveCount(0)
      await expect
        .poll(() => page.evaluate(() => history.state as unknown))
        .toEqual({ seat: 1 })
    }
    expect(page.url()).toBe(before)
  }
)

test(
  'with the keyboard the focus goes into the menu and comes back to the lines',
  {
    tag: ['@laptop', '@firefox']
  },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    await lines.focus()
    await page.keyboard.press('Enter')
    await expect(menu).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(lines).toBeFocused()
  }
)

test(
  'a press beside the menu puts it away and does what it does',
  {
    tag
  },
  async ({ page }) => {
    const { asked, lines, menu } = await table(page)
    await lines.click()
    await expect(menu).toBeVisible()
    await page.getByRole('button', { name: 'Call' }).click()
    await expect(menu).toHaveCount(0)
    await expect.poll(() => asked).toEqual(['act'])
  }
)

test(
  'after a mouse press on Close the space bar is for the table',
  {
    tag: '@laptop'
  },
  async ({ page }) => {
    const { asked, lines, menu } = await table(page)
    await lines.click()
    await menu.getByRole('button', { name: 'Close' }).click()
    await expect(menu).toHaveCount(0)
    await page.waitForTimeout(100)
    await page.keyboard.press('Space')
    await expect.poll(() => asked).toEqual(['act'])
  }
)

test(
  'the order of hands is a page of the menu, with a way back and the same cross',
  { tag },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    const orderOfHands = menu.getByRole('button', { name: 'Order of hands' })
    await lines.click()
    await orderOfHands.click()
    await expect(menu.getByText('Royal flush')).toBeInViewport()
    await expect(menu.getByText('High card')).toBeInViewport()
    await menu.getByRole('button', { name: 'Back' }).click()
    await orderOfHands.click()
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await lines.click()
    await expect(orderOfHands).toBeVisible()
  }
)

test(
  'a second press at the same spot closes the menu',
  { tag },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    const spot = await middle(lines)
    await page.mouse.click(spot.x, spot.y)
    await expect(menu).toBeVisible()
    await page.mouse.click(spot.x, spot.y)
    await expect(menu).toHaveCount(0)
  }
)

test(
  'a press just beside the language leaves the order of hands closed',
  {
    tag
  },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    await lines.click()
    const language = menu.getByRole('radiogroup')
    const box = (await language.boundingBox())!
    await page.mouse.click(box.x - 12, box.y + box.height / 2)
    await expect(language).toBeVisible()
  }
)

test(
  'press.down-at-once-and-until-done: a line of the menu goes down when it’s touched and rises when you slide off',
  {
    tag: ['@laptop', '@finger']
  },
  async ({ page, isMobile }) => {
    const { lines, menu } = await table(page)
    await lines.click()
    const leave = menu.getByRole('button', { name: 'Fold and leave' })
    const pointer = await hand(page, isMobile)
    const at = await middle(leave)
    await pointer.down(at)
    await expect(leave).toHaveAttribute('data-pressed', 'true')
    await pointer.move({ x: at.x, y: at.y - 100 })
    await expect(leave).not.toHaveAttribute('data-pressed')
    await pointer.up()
    await expect(leave).toBeVisible()
  }
)

// Unlike a room opened from the title, this link has another site behind it.
// These check history traversal; Chromium toolbar Back may skip entries created before document activation.
for (const away of [false, true]) {
  test(
    `back.from-door-is-title: a direct invitation ${away ? 'asks who you are' : 'asks your name'}`,
    { tag },
    async ({ page, browser, baseURL }) => {
      test.setTimeout(60_000)
      const owner = await browser.newContext({ baseURL, locale: 'en-US' })
      try {
        const made = await owner.request.post('/rooms', {
          headers: { 'x-real-ip': houseAddress() }
        })
        expect(made.status()).toBe(201)
        const { key } = (await made.json()) as { key: string }
        const link = `${baseURL}/t/${key}?lang=en`
        const host = await owner.newPage()
        await host.goto(link)
        await host.getByRole('textbox', { name: 'Your name' }).fill('Oak')
        await host.getByRole('button', { name: 'Sit down' }).click()
        await expect(host.locator('.me .purse')).toBeVisible()
        if (away) await owner.close()

        const invitation = 'http://invitation.test/'
        await page.route(invitation, route =>
          route.fulfill({
            contentType: 'text/html',
            body: `<a href="${link}">Invitation</a>`
          })
        )
        await page.goto(invitation)
        await page.getByRole('link', { name: 'Invitation' }).click()
        const question = away
          ? page.getByText('Are you Oak?')
          : page.getByRole('textbox', { name: 'Your name' })
        await expect(question).toBeVisible()
        await expect(page).toHaveURL(link)
        const title = page.getByRole('button', { name: 'New room' })
        const length = await page.evaluate(() => history.length)

        await page.goBack({ waitUntil: 'commit' })
        await expect(title).toBeVisible()
        await expect(page).toHaveURL(`${baseURL}/?lang=en`)
        await page.goBack({ waitUntil: 'commit' })
        await expect(
          page.getByRole('link', { name: 'Invitation' })
        ).toBeVisible()
        await page.goForward({ waitUntil: 'commit' })
        await expect(title).toBeVisible()
        await page.goForward({ waitUntil: 'commit' })
        await expect(question).toBeVisible()
        await expect(page).toHaveURL(link)
        await page.reload()
        await expect(question).toBeVisible()
        expect(await page.evaluate(() => history.length)).toBe(length)
        await page.goBack({ waitUntil: 'commit' })
        await expect(title).toBeVisible()
      } finally {
        await owner.close()
      }
    }
  )
}
