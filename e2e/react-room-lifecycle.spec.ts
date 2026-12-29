import { expect, test, type Page } from '@playwright/test'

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
    await button(page, 'New room').click()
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
