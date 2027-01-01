import { expect, test, type Page } from '@playwright/test'
import { watchSound, starts } from './audio.ts'
import { hiddenTable, openHiddenSolo, openRoom } from './sound-table.ts'
import { mine, things } from './solo.ts'
import { middle } from './hand.ts'

async function ownStack(page: Page, solo: boolean) {
  if (solo) {
    const [top, ...chips] = await mine(page, 'stacks', 'white')
    const bottom = chips.filter(c => c.left === top.left).at(-1)!
    const x = top.left + top.width / 2
    return {
      x,
      top: top.top + top.height / 3,
      bottom: bottom.top + bottom.height - 5
    }
  }
  const stack = page.locator('.me .slot[data-col=w0]')
  const top = (await stack.locator('g.c').last().boundingBox())!
  const ground = (await stack.boundingBox())!
  return {
    x: ground.x + ground.width / 2,
    top: top.y + top.height / 3,
    bottom: ground.y + ground.height - 5
  }
}

async function hearChip(page: Page, before: number) {
  await expect.poll(() => starts(page)).toBe(before + 1)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.signal))
    .toBeGreaterThan(0.005)
  const proof = await page.evaluate(() => window.audioProof)
  expect(proof.offsets.at(-1)).toBeGreaterThan(0.2)
  expect(proof.offsets.at(-1)).toBeLessThan(4.0)
  await page.evaluate(() => window.audioProof.resetSignal())
}

for (const client of ['room', 'single player'] as const) {
  test(`sound.stack-parts: ${client} clicks only when the stack grip changes @laptop @finger`, async ({
    page
  }) => {
    const solo = client === 'single player'
    if (solo) await openHiddenSolo(page)
    else {
      await watchSound(page)
      await openRoom(page, hiddenTable())
    }
    // The first click on bare cloth allows the browser to use its speaker.
    await page.mouse.click(15, 15)
    await page.waitForTimeout(600)
    const stack = await ownStack(page, solo)
    expect(await starts(page)).toBe(0)
    const gripped = solo
      ? page.locator('.held-count')
      : page.locator('.me .slot[data-col=w0] .tag')
    await page.mouse.move(stack.x, stack.top)
    await expect(gripped).toBeVisible()
    const firstGrip = await gripped.textContent()
    await hearChip(page, 0)
    // The little wobble does not choose another chip.
    await page.mouse.move(stack.x, stack.top + 1)
    await page.mouse.move(stack.x, stack.top - 1)
    await page.mouse.move(stack.x, stack.top)
    await page.waitForTimeout(200)
    expect(await starts(page)).toBe(1)
    await page.mouse.move(stack.x, stack.bottom)
    await expect(gripped).not.toHaveText(firstGrip!)
    await hearChip(page, 1)
    // A redraw or leaving the parted stack is quiet. The next own stack point can sound.
    await page.mouse.move(15, 15)
    const theirChip = solo
      ? await (async () => {
          const [chip] = (await things(page)).filter(
            c => c.at === 'stacks' && c.top < 300
          )
          return {
            x: chip.left + chip.width / 2,
            y: chip.top + chip.height / 2
          }
        })()
      : await middle(page.locator('.rival .stack').first())
    await page.mouse.move(theirChip.x, theirChip.y)
    await page.waitForTimeout(200)
    expect(await starts(page)).toBe(2)
    await page.mouse.move(stack.x, stack.top)
    await hearChip(page, 2)
    expect(await starts(page)).toBe(3)
    await page.waitForTimeout(100)
    // Alternate quickly between two valid grips. Even when every move is
    // large enough to choose another count, clicks stay separately audible.
    for (let i = 0; i < 8; i++)
      await page.mouse.move(stack.x, i % 2 ? stack.top : stack.bottom)
    await page.waitForTimeout(300)
    const times = await page.evaluate(() =>
      window.audioProof.startedAt.slice(3)
    )
    expect(times.length).toBeGreaterThan(0)
    expect(times.slice(1).every((at, i) => at - times[i] >= 50)).toBe(true)
  })

  test(`mouse.point-parts-stack: ${client} keeps the same visible grip on Firefox @firefox`, async ({
    page
  }) => {
    const solo = client === 'single player'
    if (solo) await openHiddenSolo(page)
    else await openRoom(page, hiddenTable())
    const stack = await ownStack(page, solo)
    const gripped = solo
      ? page.locator('.held-count')
      : page.locator('.me .slot[data-col=w0] .tag')
    await page.mouse.move(stack.x, stack.top)
    await expect(gripped).toBeVisible()
    const first = await gripped.textContent()
    await page.mouse.move(stack.x, stack.top + 1)
    await expect(gripped).toHaveText(first!)
    await page.mouse.move(stack.x, stack.bottom)
    await expect(gripped).not.toHaveText(first!)
    await page.mouse.move(15, 15)
    await expect(gripped).toHaveCount(0)
  })
}
