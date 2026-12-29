import { expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'
import * as E from '../src/engine.ts'

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })

async function sit(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, 'Sit down').click()
  await expect(page.locator('main.cloth')).toBeVisible()
}

async function leave(page: Page, folding = false) {
  await button(page, 'Menu').click()
  await button(page, folding ? 'Fold and leave' : 'Leave').click()
  await page.waitForURL('**/new')
}

async function line(page: Page, name: string, holding: string, net: string) {
  const paper = page.locator('.paper')
  await button(page, 'Menu').click()
  const row = paper
    .locator('li')
    .filter({ has: page.getByText(name, { exact: true }) })
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(holding)
  await expect(row.locator('b')).toHaveText(net)
  await button(page, 'Close').click()
}

test('the practice menu shows its controls before the hand rankings @phone', async ({
  page
}) => {
  await page.goto('/new/solo')
  await button(page, 'Deal').click()
  await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
  for (let i = 1; i <= 2; i++) await page.keyboard.press(String(i))
  await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(2)
  await button(page, 'Menu').click()
  const corner = page.locator('.corner')
  const controls = [
    page.getByRole('radio', { name: '한국어' }),
    button(page, 'Start over'),
    button(page, 'Fold and leave')
  ]
  for (const control of controls)
    await expect
      .poll(() =>
        control.evaluate(e => {
          const box = e.getBoundingClientRect()
          const sheet = e.closest('.corner')!.getBoundingClientRect()
          return (
            box.top >= sheet.top &&
            box.bottom <= Math.min(sheet.bottom, innerHeight)
          )
        })
      )
      .toBe(true)
  expect(await corner.evaluate(e => e.scrollTop)).toBe(0)
  await controls[0].click()
  await button(page, '닫기').click()
  await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(2)
})

test('changing language in practice keeps the staged chips yours @phone', async ({
  page
}) => {
  const table = E.newTable()
  E.sit(table, 'you', '~me')
  for (const id of ['1', '2', '3']) E.sit(table, id, `~${id}`)
  E.deal(table, () => 0, Date.now(), 'you')
  const hand = table.hand!
  for (const seat of hand.seats) E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  while (!hand.due) E.act(table, hand.seats[hand.turn].id, { k: 'check' })
  E.nextCard(table)
  while (hand.seats[hand.turn].id !== 'you')
    E.act(table, hand.seats[hand.turn].id, { k: 'check' })
  await page.addInitScript(
    saved => localStorage.setItem('react-practice-v1', saved),
    JSON.stringify({ table, wants: null })
  )
  await page.goto('/new/solo')
  await expect(button(page, 'Check')).toBeVisible()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  const cloth = page.locator('.thing[data-at="cloth"]')
  await expect(cloth).toHaveCount(2)
  const ids = await cloth.evaluateAll(chips =>
    chips.map(c => c.getAttribute('data-id')).sort()
  )
  await button(page, 'Menu').click()
  await page.getByRole('radio', { name: '한국어' }).click()
  await button(page, '닫기').click()
  expect(
    await cloth.evaluateAll(chips =>
      chips.map(c => c.getAttribute('data-id')).sort()
    )
  ).toEqual(ids)
})

test('free.at-their-place, free.line-stays, free.back-with-what-they-had, free.newcomer-is-new, door.updates-by-itself @phone', async ({
  page,
  browser
}, info) => {
  test.setTimeout(90000)
  const contexts = await Promise.all(
    Array.from({ length: 4 }, () =>
      browser.newContext({
        viewport: { width: 1470, height: 800 },
        locale: 'en-US'
      })
    )
  )
  const [cleo, dane, bo, eli] = await Promise.all(
    contexts.map(c => c.newPage())
  )
  try {
    await page.goto('/new')
    await pressNewRoom(page, button(page, 'New room'))
    await sit(page, 'Ari')
    const link = page.url()
    for (const [person, name] of [
      [cleo, 'Cleo'],
      [dane, 'Dane'],
      [bo, 'Bo']
    ] as const) {
      await person.goto(link)
      await sit(person, name)
    }
    await eli.goto(link)
    await expect(
      eli.getByText('All four places are taken.', { exact: true })
    ).toBeVisible()
    await button(page, 'Deal').click()
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
    await leave(cleo, true)
    await expect(page.getByText('Away', { exact: true })).toBeVisible()
    await expect(button(page, 'Free this place')).toHaveCount(0)
    await leave(dane, true)
    await leave(bo, true)
    await expect(page.getByText('Won 4', { exact: true })).toBeVisible()
    for (const person of [dane, bo]) {
      await person.goto(link)
      await expect(person.locator('main.cloth')).toBeVisible()
    }
    await expect(button(page, 'Free this place')).toHaveCount(1)
    await expect(button(bo, 'Free this place')).toHaveCount(1)
    await page.screenshot({ path: info.outputPath('away-place-phone.png') })
    await bo.screenshot({ path: info.outputPath('away-place-laptop.png') })
    await line(page, 'Cleo', 'Has 299', '−1')
    await button(page, 'Free this place').click()
    await expect(eli.getByRole('textbox', { name: 'Your name' })).toBeVisible()
    await line(bo, 'Cleo', 'Got up with 299', '−1')
    await cleo.goto(link)
    await sit(cleo, 'Cleo')
    await line(bo, 'Cleo', 'Has 299', '−1')
    await leave(cleo)
    await button(bo, 'Free this place').click()
    await sit(eli, 'Eli')
    await line(bo, 'Eli', 'Has 300', '0')
    await line(bo, 'Cleo', 'Got up with 299', '−1')
  } finally {
    await Promise.all(contexts.map(c => c.close()))
  }
})

async function choose(page: Page) {
  await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
  for (let i = 1; i <= 2; i++) {
    await page.keyboard.press(String(i))
    await expect(page.locator('.thing[data-at="spots"]')).toHaveCount(i)
  }
  await button(page, 'Show these two').click()
}

async function next(pages: Page[], word: string) {
  const who = await Promise.any(
    pages.map(async p => {
      await button(p, word).waitFor({ timeout: 20000 })
      return p
    })
  )
  await button(who, word).click()
  return who
}

async function playAllIn(page: Page, other: Page) {
  const pages = [page, other]
  for (const p of pages) await expect(button(p, 'Start over')).toHaveCount(0)
  await button(page, 'Deal').click()
  await choose(page)
  await choose(other)
  await button(page, 'Deal').click()
  const first = await next(pages, 'Check')
  await next(
    pages.filter(p => p !== first),
    'Check'
  )
  await button(page, 'Deal').click()
  const raised = await next(pages, 'All in 299')
  await next(
    pages.filter(p => p !== raised),
    'All in 299'
  )
  await button(page, 'Deal').click()
  for (const p of pages) {
    await expect(p.getByText('Won 600', { exact: true })).toBeVisible({
      timeout: 20000
    })
    await expect(button(p, 'Start over')).toBeVisible()
  }
  const ownHeap = await page
    .locator('.thing[data-at="won"]')
    .evaluateAll(chips =>
      chips.some(c => c.getBoundingClientRect().y > innerHeight / 2)
    )
  return ownHeap ? page : other
}

for (const role of ['winner', 'loser'] as const) {
  test(`seal.start-over-seals: ${role} can seal an all-chips-won room and both old links lead to the same room @phone`, async ({
    page,
    browser
  }, info) => {
    test.setTimeout(90000)
    const context = await browser.newContext({
      viewport: { width: 1470, height: 800 },
      locale: 'en-US'
    })
    const other = await context.newPage()
    const pages = [page, other]
    try {
      await page.goto('/new')
      await pressNewRoom(page, button(page, 'New room'))
      await sit(page, 'Ari')
      const old = page.url()
      await other.goto(old)
      await sit(other, 'Bo')
      const winner = await playAllIn(page, other)
      const initiator =
        role === 'winner' ? winner : pages.find(p => p !== winner)!
      const winnerName = winner === page ? 'Ari' : 'Bo'
      const loserName = winnerName === 'Ari' ? 'Bo' : 'Ari'
      await page.screenshot({ path: info.outputPath('all-chips-phone.png') })
      await other.screenshot({ path: info.outputPath('all-chips-laptop.png') })
      await button(initiator, 'Start over').click()
      for (const p of pages) {
        await expect(p.locator('.sealed')).toBeVisible()
        await expect(
          p
            .locator('.paper li')
            .filter({ has: p.getByText(winnerName, { exact: true }) })
            .locator('b')
        ).toHaveText('+300')
        await expect(
          p
            .locator('.paper li')
            .filter({ has: p.getByText(loserName, { exact: true }) })
            .locator('b')
        ).toHaveText('−300')
        await expect(p.locator('.paper')).not.toContainText('Away')
        expect(p.url()).toEqual(old)
      }
      await page.screenshot({ path: info.outputPath('sealed-paper.png') })
      // Old and new clients use the same server. Reopen one old link with the original client.
      const legacy = role === 'winner' ? other : page
      const modern = legacy === page ? other : page
      await legacy.goto(old.replace('/new/t/', '/t/') + '?lang=en')
      await expect(legacy.locator('main.sealed')).toBeVisible()
      await expect(legacy.locator('.scores')).toContainText(winnerName)
      await expect(legacy.locator('.scores')).toContainText('+300')
      await expect(legacy.locator('.scores')).toContainText('−300')
      await button(modern, 'Play again').click()
      await modern.waitForURL(
        u => u.href !== old && u.pathname.startsWith('/new/t/')
      )
      await expect(modern.locator('main.cloth')).toBeVisible()
      await legacy.waitForTimeout(400) // The original client requires its newly drawn button to have stood for 350ms.
      await button(legacy, 'Play again').click()
      const nextKey = new URL(modern.url()).pathname.split('/').at(-1)
      await legacy.waitForURL(u => u.pathname === `/t/${nextKey}`)
      await expect(legacy.locator('.me .purse')).toBeVisible()
      await line(modern, 'You', 'Has 300', '0')
      await line(modern, modern === page ? 'Bo' : 'Ari', 'Has 300', '0')
      // The old link still shows the same final paper after both people sit down in the new room.
      await modern.goto(old)
      await expect(modern.locator('.paper li')).toHaveCount(2)
      await expect(modern.locator('.paper')).toContainText('+300')
      await expect(modern.locator('.paper')).toContainText('−300')
    } finally {
      await context.close()
    }
  })
}

test('free.back-with-what-they-had: a loan stays on the paper after freeing and returning, and prevents Start over @phone', async ({
  page,
  browser
}, info) => {
  test.setTimeout(90000)
  const contexts = await Promise.all(
    Array.from({ length: 3 }, () =>
      browser.newContext({
        viewport: { width: 1470, height: 800 },
        locale: 'en-US'
      })
    )
  )
  const [other, cleo, dane] = await Promise.all(contexts.map(c => c.newPage()))
  try {
    await page.goto('/new')
    await pressNewRoom(page, button(page, 'New room'))
    await sit(page, 'Ari')
    const link = page.url()
    await other.goto(link)
    await sit(other, 'Bo')
    const winner = await playAllIn(page, other)
    const borrower = winner === page ? other : page
    const borrowerName = borrower === page ? 'Ari' : 'Bo'
    const winnerName = winner === page ? 'Ari' : 'Bo'
    const heap = winner.locator('.thing[data-at="won"]')
    const top = await heap.evaluateAll(
      chips =>
        chips
          .map(c => ({
            box: c.getBoundingClientRect(),
            z: +getComputedStyle(c).zIndex
          }))
          .sort((a, b) => b.z - a.z)
          .map(c => ({
            x: c.box.x + c.box.width / 2,
            y: c.box.y + c.box.height / 4
          }))[0]
    )
    await winner.mouse.click(top.x, top.y)
    await expect(heap).toHaveCount(0)
    await expect(
      winner.locator('.label .count').getByText('600', { exact: true })
    ).toBeVisible()
    const black = await winner
      .locator('.thing[data-at="stacks"][data-id^="black"]')
      .evaluateAll(
        chips =>
          chips
            .map(c => ({
              box: c.getBoundingClientRect(),
              z: +getComputedStyle(c).zIndex
            }))
            .sort((a, b) => b.z - a.z)
            .map(c => ({
              x: c.box.x + c.box.width / 2,
              y: c.box.y + c.box.height / 4
            }))[0]
      )
    const outline = winner.locator('.chip-outline')
    await expect(outline).toHaveCount(1)
    const to = (await outline.boundingBox())!
    await winner.mouse.move(black.x, black.y)
    await winner.mouse.down()
    await winner.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
      steps: 12
    })
    await expect(button(winner, 'Lend 50')).toBeVisible()
    await winner.mouse.up()
    await expect(
      winner.locator('.label .count').getByText('50', { exact: true })
    ).toBeVisible()
    await expect(button(winner, 'Start over')).toHaveCount(0)
    await expect(button(borrower, 'Start over')).toHaveCount(0)
    for (const [person, name] of [
      [cleo, 'Cleo'],
      [dane, 'Dane']
    ] as const) {
      await person.goto(link)
      await sit(person, name)
    }
    await leave(borrower)
    await expect(button(winner, 'Start over')).toHaveCount(0)
    await expect(button(winner, 'Free this place')).toHaveCount(1)
    await line(winner, borrowerName, 'Has 50', '−300')
    await button(winner, 'Free this place').click()
    await line(winner, borrowerName, 'Got up with 50', '−300')
    await borrower.goto(link)
    await sit(borrower, borrowerName)
    await line(winner, borrowerName, 'Has 50', '−300')
    await line(borrower, winnerName, 'Has 550', '+300')
    await button(winner, 'Menu').click()
    await expect(winner.locator('.paper li')).toHaveCount(4)
    await expect(winner.locator('.paper')).toContainText(
      `${borrowerName} borrowed 50 from ${winnerName}`
    )
    await winner.screenshot({
      path: info.outputPath('loan-paper-after-return.png')
    })
  } finally {
    await Promise.all(contexts.map(c => c.close()))
  }
})
