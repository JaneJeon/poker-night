import { expect, test } from '@playwright/test'
import { beforeEnd } from './showdown.ts'

declare global {
  interface Window {
    stackCountFrames: { count: string | null; moving: boolean }[]
  }
}

test('number.counts-its-place: a sparse stack still counts during the next deal @phone', async ({
  page
}) => {
  await page.setViewportSize({ width: 402, height: 681 })
  await page.addInitScript(
    saved => localStorage.setItem('react-solo', saved),
    JSON.stringify({ table: beforeEnd(), wants: null })
  )
  await page.goto('/solo?lang=en')
  const call = page.getByRole('button', { name: 'Call 2', exact: true })
  await expect(call).toBeEnabled()
  for (let i = 0; i < 2; i++) {
    const top = await page.locator('.thing[data-at="stacks"]').evaluateAll(
      elements =>
        elements
          .filter(
            e =>
              (e as HTMLElement).dataset.id!.startsWith('white') &&
              e.getBoundingClientRect().y > innerHeight * 0.45 &&
              e.getBoundingClientRect().x < 140
          )
          .map(e => {
            const b = e.getBoundingClientRect()
            return { x: b.x, y: b.y, width: b.width }
          })
          .sort((a, b) => a.y - b.y)[0]
    )
    await page.mouse.move(top.x + top.width / 2, top.y + 3)
    await page.mouse.down()
    await page.mouse.move(top.x + top.width / 2, top.y - 25, { steps: 4 })
    const outline = page.locator('.chip-outline[data-place="cloth"]').first()
    const box = (await outline.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
      steps: 6
    })
    await page.mouse.up()
    await expect(page.locator('.thing[data-at="cloth"]')).toHaveCount(i + 1)
  }
  await call.click()
  const next = page.getByRole('button', { name: 'Next hand', exact: true })
  await expect(next).toBeEnabled({ timeout: 20000 })
  const count = page.locator('[data-for="has me"]')
  await expect(count).toHaveText('297')
  await page.evaluate(() => {
    window.stackCountFrames = []
    function sample() {
      window.stackCountFrames.push({
        count:
          document.querySelector('[data-for="has me"]')?.textContent ?? null,
        moving: !!document
          .querySelector('[data-id="white65"]')
          ?.getAnimations()
          .some(a => a.playState === 'running')
      })
      if (window.stackCountFrames.length < 300) requestAnimationFrame(sample)
    }
    sample()
  })
  await next.click()
  await expect(count).toHaveText('296', { timeout: 5000 })
  const frames = await page.evaluate(() => window.stackCountFrames)
  const moving = frames.filter(f => f.moving)
  expect(moving.length).toBeGreaterThan(0)
  expect(moving.every(f => f.count === '297')).toBe(true)
  expect(frames.every(f => f.count === '297' || f.count === '296')).toBe(true)
})
