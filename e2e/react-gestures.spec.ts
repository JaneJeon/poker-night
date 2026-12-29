import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
async function sit(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name)
  await button(page, 'Sit down').click()
  await expect(page.locator('main.cloth')).toBeVisible()
}
async function choose(page: Page) {
  await expect(
    page.locator('.lit').getByText('Pick two', { exact: true })
  ).toBeVisible()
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

const red = '.thing[data-at="stacks"][data-id^="red"]'
async function reds(page: Page, own: boolean) {
  return page.locator(red).evaluateAll(
    (chips, own) =>
      chips
        .map(e => {
          const r = e.getBoundingClientRect()
          return {
            id: (e as HTMLElement).dataset.id!,
            x: r.x + r.width / 2,
            y: r.y + r.height / 2
          }
        })
        .filter(r => r.y > innerHeight / 2 === own)
        .sort((a, b) => a.y - b.y),
    own
  )
}

test('unsaid.others-see-lifted: a real waiting player holds a red, then puts it back @phone', async ({
  page,
  browser
}, testInfo) => {
  test.setTimeout(90_000)
  const second = await browser.newContext({
    viewport: { width: 1470, height: 800 },
    locale: 'en-US'
  })
  const laptop = await second.newPage()
  try {
    await page.goto('/new')
    await button(page, 'New room').click()
    await sit(page, 'Player One')
    await laptop.goto(page.url())
    await sit(laptop, 'Player Two')
    await button(page, 'Deal').click()
    await choose(page)
    await choose(laptop)
    await button(page, 'Deal').click()
    const actor = await Promise.any(
      [page, laptop].map(async p => {
        await button(p, 'Check').waitFor({ timeout: 15000 })
        return p
      })
    )
    const waiting = actor === page ? laptop : page
    const held = (await reds(waiting, true))[0]
    const before = await reds(actor, false)
    expect(before.length).toBeGreaterThan(0)
    const countBefore = await actor.locator('.label .count').allTextContents()
    expect(countBefore).toContain('299')
    const chipsBefore = await actor.locator('.thing[data-at="bet"]').count()
    await waiting.mouse.move(held.x, held.y)
    await waiting.mouse.down()
    await waiting.mouse.move(held.x + 14, held.y - 35)
    await expect(waiting.locator('.thing[data-at="fingers"]')).toHaveCount(1)
    const lifted = async () => {
      const now = await reds(actor, false)
      return now.some(r => before.some(b => b.id === r.id && b.y - r.y > 3))
    }
    await expect.poll(lifted).toBe(true)
    await actor.screenshot({ path: testInfo.outputPath('other-seat-held.png') })
    await waiting.screenshot({ path: testInfo.outputPath('own-seat-held.png') })
    await expect(actor.locator('.thing[data-at="bet"]')).toHaveCount(
      chipsBefore
    )
    expect(await actor.locator('.label .count').allTextContents()).toEqual(
      countBefore
    )
    // The lifting survives the initial volatile message and remains while the hand is there.
    await actor.waitForTimeout(1700)
    await expect.poll(lifted).toBe(true)
    await waiting.mouse.move(held.x, held.y)
    await waiting.mouse.up()
    await expect(waiting.locator('.thing[data-at="fingers"]')).toHaveCount(0)
    await expect.poll(lifted).toBe(false)
    await actor.screenshot({
      path: testInfo.outputPath('other-seat-released.png')
    })
    expect(await actor.locator('.label .count').allTextContents()).toEqual(
      countBefore
    )

    // A second lift stays an unsaid chip while the other person's check
    // ends their turn. Putting it back still commits nothing.
    await waiting.mouse.move(held.x, held.y)
    await waiting.mouse.down()
    await waiting.mouse.move(held.x + 14, held.y - 35)
    await expect(waiting.locator('.thing[data-at="fingers"]')).toHaveCount(1)
    await expect.poll(lifted).toBe(true)
    await button(actor, 'Check').click()
    await expect(waiting.getByText('Your turn', { exact: true })).toBeVisible()
    await waiting.mouse.move(held.x, held.y)
    await waiting.mouse.up()
    await expect(waiting.locator('.thing[data-at="fingers"]')).toHaveCount(0)
    await expect.poll(lifted).toBe(false)
    await expect(actor.locator('.thing[data-at="bet"]')).toHaveCount(
      chipsBefore
    )
    expect(await actor.locator('.label .count').allTextContents()).toEqual(
      countBefore
    )
    await actor.screenshot({
      path: testInfo.outputPath('other-seat-turn-passed.png')
    })
  } finally {
    await second.close()
  }
})
