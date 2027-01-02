// A menu must fit the space that belongs to it, even after the table moves.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { moments } from './moments.ts'
import { mine, yourTurn } from './solo.ts'
import { hand } from './hand.ts'

const bounds = async (target: Locator) => (await target.boundingBox())!
const view = moments.find(m => m.name === 'Your turn, 4 to call')!.view

async function room(page: Page, lang: string, state = view) {
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(text => {
      if (String(text).includes('"hi"')) ws.send('{"hi":1}')
    })
    ws.send(JSON.stringify({ ...(state as object), needed: true }))
  })
  await page.goto('/t/dev?lang=' + lang)
}

for (const language of ['en', 'ko']) {
  test(
    'corner.never-covers-you: the room sheet fits before and after turning the phone in ' +
      language,
    { tag: ['@phone', '@finger'] },
    async ({ page }) => {
      await room(page, language)
      const opener = page.locator('.strip .icon-button')
      await opener.click()
      const sheet = page.getByRole('dialog')
      const rows = sheet.locator('tbody tr')
      await expect(rows).toHaveCount(4)
      for (const [width, height] of [
        [402, 681],
        [745, 393],
        [320, 568],
        [390, 844]
      ]) {
        await page.setViewportSize({ width, height })
        await expect
          .poll(async () => {
            const me = await bounds(page.locator('.me'))
            const menu = await bounds(sheet)
            const trigger = await bounds(opener)
            const close = await bounds(sheet.locator('header .icon-button'))
            return (
              menu.x >= 0 &&
              menu.y >= 0 &&
              menu.x + menu.width <= width + 1 &&
              menu.y + menu.height <= height + 1 &&
              (menu.x + menu.width <= me.x + 1 ||
                menu.y + menu.height <= me.y + 1) &&
              Math.abs(trigger.x - close.x) <= 1 &&
              Math.abs(trigger.y - close.y) <= 1
            )
          })
          .toBe(true)
        const header = sheet.getByRole('columnheader').last()
        const first = rows.first()
        await expect(first).toBeInViewport({ ratio: 0.97 })
        await expect(header).toBeInViewport({ ratio: 0.97 })
        await expect(sheet.locator('footer button').last()).toBeInViewport({
          ratio: 0.97
        })
        expect(
          await sheet.evaluate(e => e.scrollWidth - e.clientWidth)
        ).toBeLessThanOrEqual(1)
        if (width >= 390)
          await expect(rows.last()).toBeInViewport({ ratio: 0.95 })
        const controls = sheet.locator('.menu-options button.menu-row').last()
        const lang = await bounds(sheet.getByRole('radiogroup'))
        const handRanks = await bounds(controls)
        expect(handRanks.y + handRanks.height).toBeLessThanOrEqual(lang.y)
      }
    }
  )
}

test(
  'corner.solo: cancelling a restart keeps the same hand, a fresh start clears it',
  { tag: ['@phone', '@laptop', '@firefox', '@finger'] },
  async ({ page }) => {
    await page.addInitScript(
      s => localStorage.setItem('react-solo', s),
      JSON.stringify({ table: yourTurn(), wants: null })
    )
    await page.goto('/solo?lang=en')
    const check = page.getByRole('button', { name: 'Check', exact: true })
    await expect(check).toBeEnabled()
    const before = await page.evaluate(() => localStorage.getItem('react-solo'))
    await page.getByRole('button', { name: 'Menu' }).click()
    const sheet = page.getByRole('dialog', {
      name: 'Menu',
      includeHidden: true
    })
    const restart = sheet.getByRole('button', {
      name: 'Start over',
      exact: true
    })
    await restart.click()
    await expect(
      page.getByRole('heading', { name: 'Start over with 300 each?' })
    ).toBeVisible()
    const cancel = page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Cancel' })
    await expect(cancel).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(restart).toBeFocused()
    expect(await page.evaluate(() => localStorage.getItem('react-solo'))).toBe(
      before
    )
    await expect(check).toBeEnabled()
    await restart.click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Start over' })
      .click()
    await expect(sheet).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Deal', exact: true })
    ).toBeEnabled()
    const saved = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('react-solo')!) as {
          table: { hand: unknown; players: { chips: number }[] }
        }
    )
    expect(saved.table.hand).toBeNull()
    expect(saved.table.players.map(p => p.chips)).toEqual([300, 300, 300, 300])
  }
)

test(
  'corner.scores-and-actions: keyboard focus returns from the rankings without making a bet',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    await room(page, 'en')
    const open = page.getByRole('button', { name: 'Menu' })
    await open.focus()
    await page.keyboard.press('Enter')
    const sheet = page.getByRole('dialog', {
      name: 'Menu',
      includeHidden: true
    })
    const ranks = sheet.getByRole('button', { name: 'Hand Rankings' })
    await ranks.focus()
    await page.keyboard.press('Enter')
    const back = page
      .getByRole('dialog', { name: 'Hand Rankings' })
      .getByRole('button', { name: 'Close' })
    await expect(back).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(ranks).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()
    await expect(page.getByRole('button', { name: 'Call 4' })).toBeEnabled()
  }
)

test(
  'corner.solo: on a sideways phone you can see how to leave without searching below the scores',
  { tag: ['@phone', '@finger'] },
  async ({ page }) => {
    for (const [width, height, lang] of [
      [745, 393, 'en'],
      [568, 320, 'ko']
    ] as const) {
      await page.setViewportSize({ width, height })
      await page.goto('/solo?lang=' + lang)
      await page.locator('.strip-end button').click()
      const sheet = page.getByRole('dialog')
      const scores = sheet.getByRole('table')
      await expect(scores).toBeVisible()
      const close = sheet.locator('header .icon-button')
      const ranks = sheet.getByRole('button', {
        name: lang === 'en' ? 'Hand Rankings' : '족보'
      })
      await expect(ranks).toBeInViewport({ ratio: 0.98 })
      const leave = sheet.getByRole('button', {
        name: lang === 'en' ? 'Leave' : '나가기',
        exact: true
      })
      const paper = await bounds(scores)
      const choices = await bounds(leave)
      const icon = await bounds(close)
      const rank = await bounds(ranks)
      expect(paper.x + paper.width).toBeLessThanOrEqual(choices.x)
      expect(rank.x + rank.width).toBeLessThanOrEqual(icon.x)
      const box = await bounds(sheet)
      expect(choices.y + choices.height).toBeLessThanOrEqual(
        box.y + box.height + 1
      )
      await expect(leave).toBeInViewport({ ratio: 0.98 })
      await leave.click()
      await expect(page.locator('.title')).toBeVisible()
    }
  }
)

test(
  'corner.never-covers-you: the actual fan and both spots stay visible on a sideways phone',
  { tag: ['@phone', '@finger'] },
  async ({ page }) => {
    const choosing = moments.find(m => m.name === 'Choose two to show')!
    await page.setViewportSize({ width: 745, height: 393 })
    await room(page, 'ko', choosing.view)
    await page.locator('.strip .icon-button').click()
    const menu = page.getByRole('dialog')
    const ownCards = page.locator('.me .fan [data-do=mark],.me .pub .gap')
    await expect(ownCards).toHaveCount(6)
    for (const [width, height] of [
      [745, 393],
      [568, 320]
    ]) {
      await page.setViewportSize({ width, height })
      await expect
        .poll(async () => {
          const sheet = await bounds(menu)
          const cards = await ownCards.evaluateAll(elements =>
            elements.map(
              e =>
                e.getBoundingClientRect().toJSON() as {
                  left: number
                  right: number
                  top: number
                  bottom: number
                }
            )
          )
          return cards.every(
            c =>
              c.left > sheet.x + sheet.width &&
              c.top >= 0 &&
              c.right <= width &&
              c.bottom <= height
          )
        })
        .toBe(true)
      const paper = menu.getByRole('table')
      await expect(paper.locator('tbody tr').first()).toBeInViewport({
        ratio: 0.98
      })
      const first = await bounds(paper.getByRole('rowheader').first())
      expect(first.width).toBeGreaterThanOrEqual(85)
    }
  }
)

for (const mode of ['practice', 'room'] as const)
  test(
    `strip.corner-is-three-lines: open scores follow a wider ${mode} table`,
    { tag: ['@laptop', '@finger'] },
    async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      if (mode === 'room') await room(page, 'en')
      else await page.goto('/solo?lang=en')
      const open = page.getByRole('button', { name: 'Menu', exact: true })
      await open.click()
      const close = page.getByRole('button', { name: 'Close', exact: true })
      await expect(close).toBeVisible()
      for (const [width, height] of [
        [1440, 850],
        [1760, 850],
        [2000, 850],
        [390, 844],
        [1120, 740]
      ]) {
        await page.setViewportSize({ width, height })
        await expect
          .poll(async () => {
            const trigger = await bounds(open)
            const cross = await bounds(close)
            return Math.max(
              Math.abs(trigger.x - cross.x),
              Math.abs(trigger.y - cross.y)
            )
          })
          .toBeLessThan(1)
      }
      await close.click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
  )

for (const mode of ['practice', 'room'] as const) {
  test(`corner.modal: ${mode} rankings return to the scores @finger @phone @laptop @firefox`, async ({
    page
  }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 568 })
    if (mode === 'practice') {
      await page.addInitScript(
        s => localStorage.setItem('react-solo', s),
        JSON.stringify({ table: yourTurn(), wants: null })
      )
      await page.goto('/solo?lang=en')
    } else {
      const state = moments.find(m => m.name === 'Your turn, 4 to call')!.view
      await page.routeWebSocket(/\/ws\//, ws => {
        ws.onMessage(text => {
          if (String(text).includes('"hi"')) ws.send('{"hi":1}')
        })
        ws.send(JSON.stringify({ ...(state as object), needed: true }))
      })
      await page.goto('/t/dev?lang=en')
    }
    await page.getByRole('button', { name: 'Menu' }).click()
    const menu = page.getByRole('dialog', { name: 'Menu', includeHidden: true })
    const ranks = menu.getByRole('button', { name: 'Hand Rankings' })
    await ranks.click()
    const modal = page.getByRole('dialog', { name: 'Hand Rankings' })
    await expect(modal).toBeVisible()
    expect(
      await page.evaluate(() => {
        const box = document
          .querySelector('.table-modal')!
          .getBoundingClientRect()
        const top = document.elementFromPoint(
          box.left + box.width / 2,
          box.top + 20
        )
        return !!top?.closest('.table-modal')
      })
    ).toBe(true)
    await expect(modal.getByRole('button', { name: 'Close' })).toBeFocused()
    if (testInfo.project.name === 'finger') {
      const scroll = modal.locator('.modal-scroll')
      const box = (await scroll.boundingBox())!
      const finger = await hand(page, true)
      await finger.down({
        x: box.x + box.width / 2,
        y: box.y + box.height - 30
      })
      await finger.move({ x: box.x + box.width / 2, y: box.y + 30 })
      await finger.up()
      await expect
        .poll(() => scroll.evaluate(e => e.scrollTop))
        .toBeGreaterThan(0)
    }
    await page.keyboard.press('1')
    await page.keyboard.press('Escape')
    await expect(modal).toHaveCount(0)
    await expect(ranks).toBeFocused()
    await ranks.click()
    await page.goBack()
    await expect(modal).toHaveCount(0)
    await expect(menu).toBeVisible()
    await ranks.click()
    if (testInfo.project.name === 'finger' || testInfo.project.name === 'phone')
      await page.locator('.table-shade').tap({ position: { x: 3, y: 3 } })
    else await page.locator('.table-shade').click({ position: { x: 3, y: 3 } })
    await expect(modal).toHaveCount(0)
    await expect(menu).toBeVisible()
  })
}

test('corner.modal: dismissal never restarts or plays through the confirmation @finger @phone @laptop @firefox', async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(
    s => localStorage.setItem('react-solo', s),
    JSON.stringify({ table: yourTurn(), wants: null })
  )
  await page.goto('/solo?lang=en')
  const before = await page.evaluate(() => localStorage.getItem('react-solo'))
  await page.getByRole('button', { name: 'Menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu', includeHidden: true })
  const restart = menu.getByRole('button', { name: 'Start over', exact: true })
  for (const method of ['escape', 'outside', 'back'] as const) {
    await restart.click()
    await expect(page.getByRole('alertdialog')).toBeVisible()
    await page.keyboard.press('1')
    await page.keyboard.press('ArrowUp')
    await page.evaluate(() =>
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })
      )
    )
    if (method === 'escape') await page.keyboard.press('Escape')
    else if (method === 'outside')
      await page.locator('.table-shade').click({ position: { x: 3, y: 3 } })
    else await page.goBack()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(menu).toBeVisible()
    await expect(restart).toBeFocused()
    expect(await page.evaluate(() => localStorage.getItem('react-solo'))).toBe(
      before
    )
    expect(await mine(page, 'cloth')).toHaveLength(0)
  }
  await menu.getByRole('button', { name: 'Close' }).click()
  await page.evaluate(() =>
    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })
    )
  )
  await expect.poll(async () => (await mine(page, 'cloth')).length).toBe(1)
})
