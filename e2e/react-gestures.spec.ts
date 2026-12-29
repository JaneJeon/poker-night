import { expect, test, type Page, type TestInfo } from '@playwright/test'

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

/** A physical edge, on the actual mobile table. Neither the owner nor the other
 * seat should see a whole revealed card while the edge is being bent. */
async function peek(owner: Page, other: Page, info: TestInfo) {
  const own = owner.locator(
    '.thing[data-at="hidden"] [data-private-peek="true"]'
  )
  const peer = other.locator(
    '.thing[data-at="hidden"] [data-private-peek="false"]'
  )
  await expect(own).toHaveCount(2)
  await expect(peer).toHaveCount(2)
  await expect(own.locator('.card[data-side="back"]')).toHaveCount(2)
  await expect(own.first().locator('.face')).toHaveCSS('visibility', 'hidden')
  await expect(peer.locator('.face')).toHaveCount(0)
  const at = await own.evaluateAll(cards => {
    const front = [...cards].sort(
      (a, b) =>
        +getComputedStyle(b.parentElement!).zIndex -
        +getComputedStyle(a.parentElement!).zIndex
    )[0]
    const r = front.getBoundingClientRect()
    return { x: r.x + r.width * 0.22, y: r.y + r.height * 0.9 }
  })
  const remoteHeight = await peer
    .first()
    .locator('.card')
    .evaluate(e => e.getBoundingClientRect().height)
  const amount = () =>
    own
      .first()
      .evaluate(e => Number(getComputedStyle(e).getPropertyValue('--peel')))
  await owner.screenshot({ path: info.outputPath('own-cards-flat.png') })

  await owner.mouse.move(at.x, at.y)
  await owner.mouse.down()
  await owner.mouse.move(at.x, at.y - 80, { steps: 6 })
  await expect.poll(amount).toBeGreaterThan(0.7)
  await expect(
    other.locator('.thing[data-at="hidden"] [data-other-peek="true"]')
  ).toHaveCount(2)
  await expect
    .poll(async () =>
      peer
        .first()
        .locator('.card')
        .evaluate(e => e.getBoundingClientRect().height)
    )
    .toBeLessThan(remoteHeight * 0.94)
  await expect(peer.locator('.face, .peeled-edge')).toHaveCount(0)
  await expect(own.locator('.card[data-side="back"]')).toHaveCount(2)
  await expect(own.first().locator('.face')).toHaveCSS('visibility', 'hidden')
  await owner.screenshot({ path: info.outputPath('own-cards-pulled.png') })
  await other.screenshot({ path: info.outputPath('other-cards-pulled.png') })
  await owner.mouse.up()
  await expect.poll(amount).toBe(0)
  await expect(other.locator('[data-other-peek="true"]')).toHaveCount(0)

  // A physical tap holds the corners up until another tap.
  await owner.touchscreen.tap(at.x, at.y)
  await expect.poll(amount).toBe(1)
  await expect(other.locator('[data-other-peek="true"]')).toHaveCount(2)
  await owner.screenshot({ path: info.outputPath('own-cards-peek.png') })
  await other.screenshot({ path: info.outputPath('other-cards-peek.png') })
  await owner.touchscreen.tap(at.x, at.y)
  await expect.poll(amount).toBe(0)
  await expect(other.locator('[data-other-peek="true"]')).toHaveCount(0)

  await owner.keyboard.press('p')
  await expect.poll(amount).toBe(1)
  await expect(other.locator('[data-other-peek="true"]')).toHaveCount(2)
  await owner.keyboard.press('p')
  await expect.poll(amount).toBe(0)
  await expect(other.locator('[data-other-peek="true"]')).toHaveCount(0)
}

test('peek.others-see-looking and unsaid.others-see-lifted in a room with two browsers @phone', async ({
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
    await peek(page, laptop, testInfo)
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
