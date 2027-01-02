import { expect, test, type Page } from '@playwright/test'
import { button, check, openSolo, yourTurn } from './solo.ts'

declare global {
  interface Window {
    checkAnimations: {
      id: string
      at: string
      x: number
      y: number
      animation: Animation
    }[]
  }
}

async function watchChecks(page: Page) {
  await page.addInitScript(() => {
    // Keep the bot's choice deterministic, without changing the saved hand.
    crypto.getRandomValues = array => {
      if (array instanceof Uint32Array) array.fill(999)
      return array
    }
    window.checkAnimations = []
    const animate = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'animate'
    )!.value as typeof Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      const animation = animate.call(this, frames, options)
      if (
        typeof options === 'object' &&
        options?.duration === 520 &&
        this.classList.contains('thing')
      ) {
        const { x, y } = this.getBoundingClientRect()
        const element = this as HTMLElement
        animation.pause()
        window.checkAnimations.push({
          id: element.dataset.id!,
          at: element.dataset.at!,
          x,
          y,
          animation
        })
      }
      return animation
    }
  })
}

async function visibleThings(page: Page, person: 'you' | 'bot') {
  return page.locator('.thing').evaluateAll(
    (elements, person) =>
      elements
        .filter(element => {
          const { x, y } = element.getBoundingClientRect()
          const at = (element as HTMLElement).dataset.at
          return (
            ['stacks', 'open', 'hidden'].includes(at!) &&
            (person === 'you' ? y > 450 : x < 500 && y < 450)
          )
        })
        .map(element => (element as HTMLElement).dataset.id!)
        .sort(),
    person
  )
}

async function setFrame(page: Page, ms: number) {
  await page.evaluate(ms => {
    for (const { animation } of window.checkAnimations)
      animation.currentTime = ms
  }, ms)
}

test('check.things-bounce: your check moves only your own things @laptop', async ({
  page
}) => {
  await watchChecks(page)
  await openSolo(page, yourTurn(), '?lang=en')
  const expected = await visibleThings(page, 'you')
  await button(page, 'Check').click()
  await expect
    .poll(() => page.evaluate(() => window.checkAnimations.length))
    .toBeGreaterThan(0)
  const yours = await page.evaluate(() =>
    window.checkAnimations.map(({ id, at, x, y }) => ({ id, at, x, y }))
  )
  expect(yours.map(t => t.id).sort()).toEqual(expected)
  expect(yours.some(t => t.at === 'stacks')).toBe(true)
  expect(yours.some(t => t.at === 'open')).toBe(true)
  expect(yours.some(t => t.at === 'hidden')).toBe(true)
  expect(
    yours.every(t => ['stacks', 'open', 'hidden'].includes(t.at) && t.y > 450)
  ).toBe(true)
  const first = page.locator(
    `[data-id="${yours.find(t => t.at === 'open')!.id}"]`
  )
  const resting = (await first.boundingBox())!.y
  if (process.env.KNOCK_EVIDENCE) {
    await setFrame(page, 114.4)
    await page.screenshot({ path: `${process.env.KNOCK_EVIDENCE}/after.png` })
  }
  for (const [index, ms] of [0, 114.4, 218.4, 322.4, 416].entries()) {
    await setFrame(page, ms)
    const y = (await first.boundingBox())!.y
    if (index === 1) expect(resting - y).toBeCloseTo(9, 0)
    if (index === 2 || index === 4) expect(y).toBeCloseTo(resting, 0)
    if (index === 3) expect(resting - y).toBeCloseTo(6, 0)
    if (process.env.KNOCK_EVIDENCE)
      await page.screenshot({
        path: `${process.env.KNOCK_EVIDENCE}/frame-${index}.png`
      })
  }
  await page.reload()
  await page.clock.runFor(100)
  expect(await page.evaluate(() => window.checkAnimations.length)).toBe(0)
})

test('check.things-bounce: a bot moves only its own things @laptop', async ({
  page
}) => {
  await watchChecks(page)
  const table = yourTurn()
  check(table)
  const when = `${table.hand!.no} ${table.hand!.n}`
  await page.addInitScript(
    saved => localStorage.setItem('react-solo', saved),
    JSON.stringify({ table, wants: { when, move: { k: 'check' } } })
  )
  await openSolo(page, undefined, '?lang=en')
  const expected = await visibleThings(page, 'bot')
  await page.clock.runFor(1100)
  const bot = await page.evaluate(() =>
    window.checkAnimations.map(({ id, at, x, y }) => ({ id, at, x, y }))
  )
  expect(bot.map(t => t.id).sort()).toEqual(expected)
  expect(bot.some(t => t.at === 'stacks')).toBe(true)
  expect(bot.some(t => t.at === 'open')).toBe(true)
  expect(bot.some(t => t.at === 'hidden')).toBe(true)
  expect(
    bot.every(
      t => ['stacks', 'open', 'hidden'].includes(t.at) && t.x < 500 && t.y < 450
    )
  ).toBe(true)
})

test('check.things-bounce: reduced motion leaves things still @laptop', async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await watchChecks(page)
  await openSolo(page, yourTurn(), '?lang=en')
  await button(page, 'Check').click()
  await page.clock.runFor(3000)
  expect(await page.evaluate(() => window.checkAnimations.length)).toBe(0)
})
