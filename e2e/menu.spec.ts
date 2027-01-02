// The three lines and the sheet they open, with one table that never changes behind them.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { hand, middle } from './hand.ts'
import { moments } from './moments.ts'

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

async function boxOf(button: Locator) {
  const box = (await button.boundingBox())!
  expect(box.width).toBe(44)
  expect(box.height).toBe(44)
  return box
}

for (const mode of ['room', 'single player'] as const) {
  async function openTable(page: Page) {
    if (mode === 'room') return table(page)
    await page.goto('/solo?lang=en')
    const lines = page.getByRole('button', { name: 'Menu' })
    await expect(lines).toBeVisible()
    return { lines, menu: page.getByRole('dialog', { name: 'Menu' }) }
  }

  test(
    `strip.corner-is-three-lines: ${mode} has one reachable corner control`,
    { tag },
    async ({ page, isMobile, browserName }, testInfo) => {
      const { lines, menu } = await openTable(page)
      const box = await boxOf(lines)
      expect(box.y).toBeGreaterThanOrEqual(6)
      expect(box.y).toBeLessThanOrEqual(12)
      await expect(lines).toHaveCSS('border-style', 'solid')
      expect(page.viewportSize()!.width - box.x - box.width).toBe(12)
      const keepsStills = ['phone', 'laptop'].includes(testInfo.project.name)
      if (keepsStills)
        await testInfo.attach('Menu before opening', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
      const edge = { x: box.x + 3, y: box.y + 3 }
      const press = (point: { x: number; y: number }) =>
        isMobile
          ? page.touchscreen.tap(point.x, point.y)
          : page.mouse.click(point.x, point.y)
      if (isMobile && browserName === 'chromium') {
        const finger = await hand(page, true)
        await finger.down(edge)
        await expect(lines).toHaveAttribute('data-pressed', 'true')
        await finger.up()
      } else await press(edge)
      const cross = menu.getByRole('button', { name: 'Close' })
      await expect(cross).toBeVisible()
      if (isMobile) await expect(cross).not.toHaveAttribute('data-hovered')
      const closeBox = await boxOf(cross)
      expect(Math.abs(closeBox.x - box.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(closeBox.y - box.y)).toBeLessThanOrEqual(1)
      if (keepsStills)
        await testInfo.attach('Menu open at the same position', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
      await menu.getByRole('button', { name: 'Hand Rankings' }).click()
      const rankings = page.getByRole('dialog', { name: 'Hand Rankings' })
      const ranksCross = rankings.getByRole('button', { name: 'Close' })
      await expect(ranksCross).toBeInViewport()
      await boxOf(ranksCross)
      await ranksCross.click()
      const returnedCross = await boxOf(cross)
      expect(Math.abs(returnedCross.x - box.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(returnedCross.y - box.y)).toBeLessThanOrEqual(1)
      await press(edge)
      await expect(menu).toHaveCount(0)
    }
  )

  test(
    `the ${mode} corner responds to hover, press and keyboard focus`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page }, testInfo) => {
      const { lines, menu } = await openTable(page)
      const idle = await lines.evaluate(
        button => getComputedStyle(button).backgroundColor
      )
      await lines.hover()
      await expect(lines).toHaveAttribute('data-hovered', 'true')
      await expect(lines).toHaveCSS('cursor', 'pointer')
      await expect(lines).not.toHaveCSS('background-color', idle)
      if (testInfo.project.name === 'laptop')
        await testInfo.attach('Menu under the pointer', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
      const hovered = await lines.evaluate(
        button => getComputedStyle(button).backgroundColor
      )
      await page.mouse.down()
      await expect(lines).toHaveAttribute('data-pressed', 'true')
      await expect(lines).not.toHaveCSS('background-color', hovered)
      await page.mouse.move(100, 100)
      await page.mouse.up()
      await expect(menu).toHaveCount(0)
      await expect(lines).toHaveCSS('background-color', idle)
      await page.keyboard.press('Tab')
      await lines.focus()
      await expect(lines).toHaveAttribute('data-focus-visible', 'true')
      await expect(lines).toHaveCSS('outline-style', 'solid')
      await page.keyboard.press('Enter')
      await expect(menu).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(lines).toBeFocused()
    }
  )
}

test(
  'the room corner leaves the cards and action buttons their former size on a phone',
  { tag: '@phone' },
  async ({ page }) => {
    await table(page)
    const own = page.locator('.me .cards .card').first()
    const others = page.locator('.rival .cards .card')
    await expect(others.first()).toBeVisible()
    expect((await own.boundingBox())!.width).toBeGreaterThanOrEqual(77.8)
    for (const card of await others.all())
      expect((await card.boundingBox())!.width).toBeGreaterThanOrEqual(49.7)
    const action = page.getByRole('button', { name: 'Call' })
    expect((await action.boundingBox())!.height).toBe(60)
  }
)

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
  'the order of hands opens over the scores and returns to them',
  { tag },
  async ({ page }) => {
    const { lines, menu } = await table(page)
    const orderOfHands = menu.getByRole('button', { name: 'Hand Rankings' })
    const rankings = page.getByRole('dialog', { name: 'Hand Rankings' })
    await lines.click()
    await orderOfHands.click()
    await expect(rankings.getByText('Royal flush')).toBeInViewport()
    await rankings.getByText('High card').scrollIntoViewIfNeeded()
    await expect(rankings.getByText('High card')).toBeInViewport()
    await rankings.getByRole('button', { name: 'Close' }).click()
    await expect(orderOfHands).toBeVisible()
    await orderOfHands.click()
    await page.keyboard.press('Escape')
    await expect(rankings).toHaveCount(0)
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

test('corner.modal: Korean words stay on both dialogs @finger', async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/solo?lang=ko')
  await page.getByRole('button', { name: '메뉴' }).tap()
  await page.getByRole('button', { name: '처음부터 다시', exact: true }).tap()
  const confirmation = page.getByRole('alertdialog', {
    name: '300개씩 받고 다시 할까요?'
  })
  await expect(confirmation).toBeVisible()
  await confirmation.getByRole('button', { name: '취소' }).tap()
  await page.getByRole('button', { name: '족보' }).tap()
  const ranks = page.getByRole('dialog', { name: '족보' })
  await expect(ranks).toBeVisible()
  await ranks.getByRole('button', { name: '닫기' }).tap()
  await expect(page.getByRole('dialog', { name: '메뉴' })).toBeVisible()
})

for (const scenario of [
  'room rankings',
  'practice rankings',
  'practice restart'
] as const) {
  test(`corner.modal: ${scenario} follows Back, Forward and reload @phone @firefox @finger`, async ({
    page
  }) => {
    if (scenario === 'room rankings') await table(page)
    else await page.goto('/solo?lang=en')
    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    const isRestart = scenario === 'practice restart'
    const choice = isRestart ? 'Start over' : 'Hand Rankings'
    const modal = isRestart
      ? page.getByRole('alertdialog', { name: 'Start over with 300 each?' })
      : page.getByRole('dialog', { name: 'Hand Rankings' })
    const before = await page.evaluate(() => localStorage.getItem('react-solo'))
    await menu.getByRole('button', { name: choice, exact: true }).click()
    await expect(modal).toBeVisible()
    await page.reload()
    await expect(modal).toBeVisible()
    await page.goBack()
    await expect(modal).toHaveCount(0)
    await expect(menu).toBeVisible()
    await page.goBack()
    await expect(menu).toHaveCount(0)
    await page.goForward()
    await expect(menu).toBeVisible()
    await page.goForward()
    await expect(modal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(modal).toHaveCount(0)
    await expect(menu).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('react-solo'))).toBe(
      before
    )
    if (isRestart) {
      await menu
        .getByRole('button', { name: 'Start over', exact: true })
        .click()
      await page.reload()
      await modal.getByRole('button', { name: 'Start over' }).click()
      await expect(menu).toHaveCount(0)
      await page.getByRole('button', { name: 'Menu' }).click()
      await expect(menu).toBeVisible()
      await expect(modal).toHaveCount(0)
    }
  })
}

test('corner.modal: a marker from the earlier build does not consume Back @phone @firefox @finger', async ({
  page
}) => {
  await page.goto('/solo?lang=en')
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await page.evaluate(() =>
    history.pushState({ ...history.state, tableModal: '0.123abc' }, '')
  )
  await page.reload()
  await expect(menu).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(
        () => (history.state as { tableModal?: string }).tableModal ?? null
      )
    )
    .toBeNull()
  await page.goBack()
  await expect(menu).toHaveCount(0)
})
