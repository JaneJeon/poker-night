import {
  expect,
  type Browser,
  type Page,
  type TestInfo
} from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'
import { still } from './stills.ts'

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
async function sit(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, 'Sit down').click()
  await expect(page.locator('main.cloth')).toBeVisible()
}
async function choose(page: Page) {
  await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
  for (let i = 0; i < 2; i++) {
    const card = await page.evaluate(() => {
      return [...document.querySelectorAll('.thing[data-at="hand"]')]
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
    })
    await page.mouse.click(card.x, card.y)
    await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(i + 1)
  }
  await button(page, 'Show these two').click()
}
async function next(pages: Page[], name: string) {
  const who = await Promise.any(
    pages.map(async page => {
      await button(page, name).waitFor({ timeout: 15000 })
      return page
    })
  )
  await button(who, name).click()
  return who
}
async function paper(
  page: Page,
  name: string,
  rows: [string, number, string][],
  info: TestInfo
) {
  await button(page, 'Menu').click()
  const sheet = page.locator('.paper')
  await expect(sheet).toBeVisible()
  for (const [person, holding, net] of rows) {
    const line = sheet
      .locator('li')
      .filter({ has: page.getByText(person, { exact: true }) })
    await expect(line).toContainText(`Has ${holding}`)
    await expect(line.locator('b')).toHaveText(net)
  }
  if (rows.some(([, holding]) => holding === 50))
    await expect(sheet).toContainText('borrowed 50')
  await still(page, info, `${name}-paper.png`)
  await button(page, 'Close').click()
  await expect(sheet).not.toBeVisible()
}
const won = '.thing[data-at="won"]'
const amount = (page: Page, n: number) =>
  page.locator('.label .count').getByText(String(n), { exact: true })

async function point(page: Page, selector: string, near: boolean) {
  return page.locator(selector).evaluateAll(
    (things, near) =>
      things
        .map(e => {
          const r = e.getBoundingClientRect()
          return {
            x: r.x + r.width * 0.5,
            y: r.y + r.height * 0.25,
            z: +getComputedStyle(e).zIndex
          }
        })
        .filter(p => p.y > innerHeight / 2 === near)
        .sort((a, b) => b.z - a.z)[0],
    near
  )
}

async function middle(locator: ReturnType<Page['locator']>) {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
async function legacyBlack(page: Page) {
  const slot = page.locator('.me .purse .slot[data-arg="k"]').first()
  const top = (await slot.locator('g.c').last().boundingBox())!
  const x = top.x + top.width / 2
  const y = top.y + top.height * 0.32
  await page.mouse.move(x, y)
  await expect
    .poll(() =>
      slot.evaluate(e =>
        Number((e as HTMLElement).style.getPropertyValue('--u'))
      )
    )
    .toBe(1)
  return { x, y }
}

type LegacyRole = 'none' | 'winner' | 'recipient'
async function playWinnings(
  page: Page,
  browser: Browser,
  info: TestInfo,
  legacyRole: LegacyRole
) {
  test.setTimeout(90_000)
  const context = await browser.newContext({
    viewport: { width: 1470, height: 800 },
    locale: 'en-US'
  })
  const laptop = await context.newPage()
  const pages = [page, laptop]
  let legacyDeals = 0
  let legacyHandNo = 0
  for (const p of pages)
    p.on('websocket', ws => {
      if (!new URL(ws.url()).pathname.startsWith('/ws/')) return
      ws.on('framesent', ({ payload }) => {
        if (
          typeof payload === 'string' &&
          (JSON.parse(payload) as { t?: string }).t === 'deal'
        )
          legacyDeals++
      })
      ws.on('framereceived', ({ payload }) => {
        if (typeof payload !== 'string') return
        const frame = JSON.parse(payload) as { hand?: { no?: number } }
        if (frame.hand?.no) legacyHandNo = frame.hand.no
      })
    })
  try {
    await page.goto('/new')
    await pressNewRoom(page, button(page, 'New room'))
    await sit(page, 'Player One')
    await laptop.goto(page.url())
    await sit(laptop, 'Player Two')
    await paper(
      page,
      'initial-phone',
      [
        ['You', 300, '0'],
        ['Player Two', 300, '0']
      ],
      info
    )
    await paper(
      laptop,
      'initial-laptop',
      [
        ['You', 300, '0'],
        ['Player One', 300, '0']
      ],
      info
    )
    await button(page, 'Deal').click()
    await choose(page)
    await choose(laptop)
    await button(page, 'Deal').click()
    const first = await next(pages, 'Check')
    await next(
      pages.filter(p => p !== first),
      'Check'
    )
    await button(page, 'Deal').click()
    const raiser = await next(pages, 'All in 299')
    await next(
      pages.filter(p => p !== raiser),
      'All in 299'
    )
    await button(page, 'Deal').click()
    for (const p of pages) {
      await expect(p.getByText('Won 600', { exact: true })).toBeVisible({
        timeout: 15000
      })
      await expect
        .poll(() =>
          p
            .locator(won)
            .evaluateAll(
              chips =>
                chips.length > 0 &&
                chips.every(
                  c => parseFloat(getComputedStyle(c).transitionDuration) < 0.3
                )
            )
        )
        .toBe(true)
      // The loan outline appears when the showdown has finished and the heap can be picked up.
      await expect(p.locator('.chip-outline')).toBeVisible()
    }
    const winner = (await point(page, won, true)) ? page : laptop
    const other = winner === page ? laptop : page
    const winnerName = winner === page ? 'Player One' : 'Player Two'
    const otherName = winner === page ? 'Player Two' : 'Player One'
    const legacy =
      legacyRole === 'winner'
        ? winner
        : legacyRole === 'recipient'
          ? other
          : null
    if (legacy) {
      await legacy.goto(legacy.url().replace('/new/t/', '/t/') + '?lang=en')
      await expect(legacy.locator('.me .purse')).toBeVisible()
      await expect(
        legacy.locator('.won').filter({ hasText: 'Won 600' })
      ).toBeVisible()
    }
    const heapAt = (p: Page) => p.locator(p === legacy ? '.won' : won)
    const balance = (p: Page, n: number) =>
      p === legacy
        ? p
            .locator('.me .purse .n,.rival .own .n')
            .getByText(String(n), { exact: true })
        : amount(p, n)
    await still(winner, info, 'winner-heap-600.png')
    await still(other, info, 'other-sees-heap-600.png')

    // Only the owner can put away the actual heap.
    const heap =
      winner === legacy
        ? await middle(winner.locator('.me button.won .heap'))
        : await point(winner, won, true)
    await winner.mouse.click(heap.x, heap.y)
    for (const p of pages) {
      await expect(heapAt(p)).toHaveCount(0)
      await expect(p.getByText('Won 600', { exact: true })).toHaveCount(1)
      await expect(p.getByText('Won 600', { exact: true })).toBeVisible()
      await expect(balance(p, 600)).toBeVisible()
    }
    await still(winner, info, 'winner-stacks-600.png')
    await still(other, info, 'other-sees-stacks-600.png')

    const outline = winner.locator(
      winner === legacy ? '.rival .own' : '.chip-outline'
    )
    await expect(outline).toHaveCount(1)
    const black =
      winner === legacy
        ? await legacyBlack(winner)
        : await point(
            winner,
            '.thing[data-at="stacks"][data-id^="black"]',
            true
          )
    const to = (await outline.boundingBox())!
    await winner.mouse.move(black.x, black.y)
    await winner.mouse.down()
    await winner.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 12
    })
    if (winner === legacy) {
      await expect(winner.locator('.hold > span g.c[data-c="k"]')).toHaveCount(
        1
      )
      await expect(winner.locator('.hold .tag')).toContainText('Lend 50')
    } else {
      await expect(
        winner.locator('.thing[data-at="fingers"][data-id^="black"]')
      ).toHaveCount(1)
      await expect(button(winner, 'Lend 50')).toBeVisible()
    }
    await still(winner, info, 'winner-offers-50.png')
    await still(other, info, 'other-sees-offer-50.png')
    await winner.mouse.up()
    for (const p of pages) {
      await expect(balance(p, 550)).toBeVisible()
      await expect(balance(p, 50)).toBeVisible()
      await expect(heapAt(p)).toHaveCount(0)
      await expect(p.getByText('Won 600', { exact: true })).toBeVisible()
    }
    await still(winner, info, 'winner-after-lend.png')
    await still(other, info, 'recipient-after-lend.png')
    if (winner !== legacy)
      await paper(
        winner,
        'winner',
        [
          ['You', 550, '+300'],
          [otherName, 50, '−300']
        ],
        info
      )
    if (other !== legacy)
      await paper(
        other,
        'recipient',
        [
          ['You', 50, '−300'],
          [winnerName, 550, '+300']
        ],
        info
      )
    if (legacy) {
      await legacy.locator('[data-do="sheet"]').click()
      const oldPaper = legacy.locator('#box')
      await expect(oldPaper.locator('.scores')).toContainText('+300')
      await expect(oldPaper.locator('.scores')).toContainText('−300')
      await expect(oldPaper.locator('.loan')).toContainText('borrowed 50')
      await still(legacy, info, 'legacy-paper.png')
      await oldPaper.locator('[data-do="sheet"]').click()
    }
    for (const p of pages) {
      await p.reload()
      await expect(balance(p, 550)).toBeVisible()
      await expect(balance(p, 50)).toBeVisible()
      await expect(heapAt(p)).toHaveCount(0)
      await expect(p.getByText('Won 600', { exact: true })).toHaveCount(1)
      await expect(p.getByText('Won 600', { exact: true })).toBeVisible()
    }
    if (winner === legacy) {
      await expect(button(winner, 'Next hand')).toBeVisible()
      // The old client's existing press guard waits 350ms after drawing a new action.
      await winner.waitForTimeout(400)
    }
    const oldDeals = legacyDeals
    await button(winner, 'Next hand').click()
    if (winner === legacy) {
      await expect.poll(() => legacyDeals).toBe(oldDeals + 1)
      await expect.poll(() => legacyHandNo).toBe(2)
    }
    for (const p of pages) {
      if (p === legacy)
        await expect(p.locator('.me .fan [data-do="mark"]')).toHaveCount(4)
      else await expect(p.locator('.thing[data-at="hand"]')).toHaveCount(8)
      await expect(balance(p, 549)).toBeVisible()
      await expect(balance(p, 49)).toBeVisible()
      await expect(p.getByText('Won 600', { exact: true })).toHaveCount(0)
    }
    await still(winner, info, 'winner-next-hand.png')
    await still(other, info, 'recipient-next-hand.png')
  } finally {
    await context.close()
  }
}

for (const role of ['none', 'winner', 'recipient'] as const) {
  test(
    role === 'none'
      ? 'end.won-heap-can-be-stacked and out.lend-by-carrying: collect 600, lend 50, play again @phone'
      : `mixed room: the ${role} uses the old client when 600 becomes 550 and 50 @phone`,
    ({ page, browser }, info) => playWinnings(page, browser, info, role)
  )
}
