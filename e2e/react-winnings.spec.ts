import { expect, test, type Page, type TestInfo } from '@playwright/test'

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
  await page.screenshot({ path: info.outputPath(`${name}-paper.png`) })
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

test('end.won-heap-can-be-stacked and out.lend-by-carrying: collect 600, lend 50, play again @phone', async ({
  page,
  browser
}, info) => {
  test.setTimeout(90_000)
  const context = await browser.newContext({
    viewport: { width: 1470, height: 800 },
    locale: 'en-US'
  })
  const laptop = await context.newPage()
  const pages = [page, laptop]
  try {
    await page.goto('/new')
    await button(page, 'New room').click()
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
    }
    const winner = (await point(page, won, true)) ? page : laptop
    const other = winner === page ? laptop : page
    const winnerName = winner === page ? 'Player One' : 'Player Two'
    const otherName = winner === page ? 'Player Two' : 'Player One'
    await winner.screenshot({ path: info.outputPath('winner-heap-600.png') })
    await other.screenshot({ path: info.outputPath('other-sees-heap-600.png') })

    // Only the owner can put away the actual heap.
    const heap = await point(winner, won, true)
    await winner.mouse.click(heap.x, heap.y)
    for (const p of pages) {
      await expect(p.locator(won)).toHaveCount(0)
      await expect(p.getByText('Won 600', { exact: true })).not.toBeVisible()
      await expect(amount(p, 600)).toBeVisible()
    }
    await winner.screenshot({ path: info.outputPath('winner-stacks-600.png') })
    await other.screenshot({
      path: info.outputPath('other-sees-stacks-600.png')
    })

    const black = await point(
      winner,
      '.thing[data-at="stacks"][data-id^="black"]',
      true
    )
    const outline = winner.locator('.chip-outline')
    await expect(outline).toHaveCount(1)
    const to = (await outline.boundingBox())!
    await winner.mouse.move(black.x, black.y)
    await winner.mouse.down()
    await winner.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 12
    })
    await expect(
      winner.locator('.thing[data-at="fingers"][data-id^="black"]')
    ).toHaveCount(1)
    await expect(button(winner, 'Lend 50')).toBeVisible()
    await winner.screenshot({ path: info.outputPath('winner-offers-50.png') })
    await other.screenshot({ path: info.outputPath('other-sees-offer-50.png') })
    await winner.mouse.up()
    for (const p of pages) {
      await expect(amount(p, 550)).toBeVisible()
      await expect(amount(p, 50)).toBeVisible()
      await expect(p.locator(won)).toHaveCount(0)
    }
    await winner.screenshot({ path: info.outputPath('winner-after-lend.png') })
    await other.screenshot({
      path: info.outputPath('recipient-after-lend.png')
    })
    await paper(
      winner,
      'winner',
      [
        ['You', 550, '+300'],
        [otherName, 50, '−300']
      ],
      info
    )
    await paper(
      other,
      'recipient',
      [
        ['You', 50, '−300'],
        [winnerName, 550, '+300']
      ],
      info
    )
    for (const p of pages) {
      await p.reload()
      await expect(amount(p, 550)).toBeVisible()
      await expect(amount(p, 50)).toBeVisible()
      await expect(p.locator(won)).toHaveCount(0)
    }
    await button(winner, 'Next hand').click()
    for (const p of pages) {
      await expect(p.locator('.thing[data-at="hand"]')).toHaveCount(8)
      await expect(amount(p, 549)).toBeVisible()
      await expect(amount(p, 49)).toBeVisible()
    }
    await winner.screenshot({ path: info.outputPath('winner-next-hand.png') })
    await other.screenshot({ path: info.outputPath('recipient-next-hand.png') })
  } finally {
    await context.close()
  }
})
