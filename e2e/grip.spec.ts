import { expect, test, type Page } from '@playwright/test'
import { sit } from '../dev/scene.ts'
import { hand, middle, type Point } from './hand.ts'
import { moments } from './moments.ts'
import { open, settle } from './table.ts'
import { button } from './buttons.ts'

const turn = moments.find(m => m.name === 'Round 2, your turn, nobody has bet')!
const whites = '.slot[data-col=w0] .stack'
const ABOVE = 54
const tag = '@finger'

test.use({ viewport: { width: 440, height: 728 } })

const look = (page: Page) =>
  page.evaluate(() => {
    const worth: Record<string, number> = { k: 50, r: 10, w: 1 }
    const chips = (selector: string) =>
      [...document.querySelectorAll<SVGElement>(selector)].filter(
        c => !c.closest('.ghost,.soon')
      )
    const value = (selector: string) =>
      chips(selector).reduce((sum, c) => sum + worth[c.dataset.c!], 0)
    return {
      stacks: Object.fromEntries(
        [...document.querySelectorAll<HTMLElement>('.slot')].map(s => [
          s.dataset.col!,
          chipsFrom(s)
        ])
      ),
      held: value('.hold g.c'),
      number: document.querySelector('.hold .tag')?.textContent ?? '',
      bottom: Math.max(
        0,
        ...chips('.hold g.c').map(c => c.getBoundingClientRect().bottom)
      ),
      front: value('.me .fore g.c')
    }
    function chipsFrom(slot: HTMLElement) {
      return [...slot.querySelectorAll('g.c')].filter(
        c => !c.closest('.ghost,.soon')
      ).length
    }
  })

async function grip(page: Page) {
  await open(page, turn, 'en')
  await expect(button(page, 'Fold')).toBeVisible()
  const pointer = await hand(page, true)
  let at = await middle(page.locator(whites))
  const before = await look(page)
  expect(before.stacks.w0).toBe(10)
  await pointer.down(at)
  expect((await look(page)).held).toBe(1)
  const deepen = async (count: number) => {
    for (let i = 0; i < 90 && (await look(page)).held < count; i++) {
      at = { x: at.x, y: at.y + 1 }
      await pointer.move(at)
    }
    const now = await look(page)
    expect(now.held).toBe(count)
    expect(now.number).toBe(String(count))
    expect(now.stacks.w0).toBe(before.stacks.w0 - count)
    expect(now.bottom).toBeLessThan(at.y - 10)
    expect(Object.entries(now.stacks).filter(([col]) => col !== 'w0')).toEqual(
      Object.entries(before.stacks).filter(([col]) => col !== 'w0')
    )
  }
  return { pointer, before, deepen, at: () => at }
}

for (const count of [1, 5, 10])
  test(
    `finger.deeper-brings-more: grip ${count} of 10 and carry to the cloth`,
    { tag },
    async ({ page }) => {
      const { pointer, deepen } = await grip(page)
      await deepen(count)
      const spot = await middle(page.locator('.me .spot'))
      await pointer.move({ x: spot.x, y: spot.y + ABOVE })
      expect((await look(page)).held).toBe(count)
      await pointer.up()
      await settle(page)
      expect((await look(page)).front).toBe(count)
      await expect(page.locator('.hold,[data-fly]')).toHaveCount(0)
    }
  )

test(
  'finger.holding-still-changes-nothing and finger.only-deepest-counts',
  { tag },
  async ({ page }) => {
    const { pointer, deepen, at } = await grip(page)
    await page.clock.runFor(1500)
    expect((await look(page)).held).toBe(1)
    await deepen(5)
    await page.clock.runFor(3000)
    expect((await look(page)).held).toBe(5)
    await pointer.move({ x: at().x, y: at().y - 6 })
    await page.clock.runFor(700)
    expect((await look(page)).held).toBe(5)
    const spot = await middle(page.locator('.me .spot'))
    await pointer.move({ x: spot.x, y: spot.y + ABOVE })
    await pointer.up()
    await settle(page)
    expect((await look(page)).front).toBe(5)
  }
)

test('finger.carries-the-last-chip-from-a-stack', { tag }, async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await open(page, turn, 'en')
  const pointer = await hand(page, true)
  const before = await look(page)
  const last = page.locator('.slot[data-col=w1] .stack')
  for (let i = 1; i < before.stacks.w1; i++) {
    await tap(pointer, await middle(last))
  }
  await settle(page)
  expect((await look(page)).stacks.w1).toBe(1)
  await pointer.down(await middle(last))
  expect((await look(page)).held).toBe(1)
  expect((await look(page)).stacks.w1).toBe(0)
  const spot = await middle(page.locator('.me .spot'))
  await pointer.move({ x: spot.x, y: spot.y + ABOVE })
  const position = await page.locator('.hold').evaluate(element => {
    const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform)
    return { x: transform.m41, y: transform.m42 }
  })
  expect(position.x).toBeCloseTo(spot.x, 0)
  expect(position.y).toBeCloseTo(spot.y, 0)
  await pointer.up()
  await settle(page)
  expect((await look(page)).front).toBe(before.stacks.w1)
  expect((await look(page)).held).toBe(0)
  await expect(page.locator('.slot[data-col=w1]')).toHaveJSProperty(
    'tagName',
    'SPAN'
  )
  await pointer.down(await middle(page.locator('.me .fore button')))
  const home = await middle(page.locator('.purse'))
  await pointer.move({ x: home.x, y: home.y + ABOVE })
  await pointer.up()
  await settle(page)
  const after = await look(page)
  expect(after.stacks).toEqual(before.stacks)
  expect(after.front).toBe(0)
  expect(after.held).toBe(0)
  expect(errors).toEqual([])
})

test('finger.let-go-on-stack-is-back', { tag }, async ({ page }) => {
  const { pointer, deepen, before } = await grip(page)
  await deepen(7)
  await pointer.up()
  await settle(page)
  const after = await look(page)
  expect(after.stacks).toEqual(before.stacks)
  expect(after.front).toBe(0)
  expect(after.held).toBe(0)
})

async function tap(pointer: Awaited<ReturnType<typeof hand>>, at: Point) {
  await pointer.down(at)
  await pointer.up()
}

test(
  'the white keyboard shortcut skips an empty stack',
  { tag },
  async ({ page }) => {
    await open(page, turn, 'en')
    const pointer = await hand(page, true)
    const last = page.locator('.me .slot[data-col=w1]')
    const first = page.locator('.me .slot[data-col=w0]')
    const count = (await look(page)).stacks.w1
    expect(count).toBeGreaterThan(0)
    for (let i = 0; i < count; i++) {
      await tap(pointer, await middle(last.locator('.stack')))
      await settle(page)
    }
    await expect(last).toHaveClass(/empty/)
    expect((await look(page)).front).toBe(count)
    await page.keyboard.press('ArrowUp')
    expect(
      await first.evaluate(e =>
        getComputedStyle(e).getPropertyValue('--u').trim()
      )
    ).toBe('1')
    expect((await look(page)).front).toBe(count)
    await page.keyboard.press('ArrowDown')
    expect(
      await first.evaluate(e =>
        getComputedStyle(e).getPropertyValue('--u').trim()
      )
    ).toBe('0')
    expect((await look(page)).front).toBe(count)
  }
)

test(
  'finger.fast-taps-all-count and finger.cloth-tap-gives-one-back',
  { tag },
  async ({ page }) => {
    await open(page, turn, 'en')
    const pointer = await hand(page, true)
    const spot = await middle(page.locator(whites))
    for (let i = 0; i < 3; i++) await tap(pointer, spot)
    await settle(page)
    expect((await look(page)).front).toBe(3)
    await tap(pointer, await middle(page.locator('.me .fore button')))
    await settle(page)
    expect((await look(page)).front).toBe(2)
  }
)

test(
  'cloth.carried-as-one: touching between two colours takes both back to their stacks',
  { tag },
  async ({ page }) => {
    await open(page, turn, 'en')
    const pointer = await hand(page, true)
    const before = await look(page)
    await tap(pointer, await middle(page.locator('.slot[data-col=r0] .stack')))
    await tap(pointer, await middle(page.locator(whites)))
    await settle(page)
    expect((await look(page)).front).toBe(11)
    const [left, right] = await page
      .locator('.me .fore button')
      .evaluateAll(stacks =>
        stacks
          .map(stack => stack.getBoundingClientRect().toJSON() as DOMRect)
          .sort((a, b) => a.x - b.x)
      )
    await pointer.down({ x: (left.right + right.left) / 2, y: left.top + 4 })
    const home = await middle(page.locator('.purse'))
    await pointer.move({ x: home.x, y: home.y + ABOVE })
    expect((await look(page)).held).toBe(11)
    await pointer.up()
    await settle(page)
    const after = await look(page)
    expect(after.front).toBe(0)
    expect(after.stacks).toEqual(before.stacks)
  }
)

test(
  'cloth.carried-as-one: touching between two colours says both as one bet',
  { tag },
  async ({ page }) => {
    await page.routeWebSocket(/\/ws\//, ws => {
      const receive = sit(text => ws.send(text))
      ws.onMessage(text => receive(String(text)))
    })
    await page.goto('/t/dev?lang=en')
    await expect(button(page, 'Fold')).toBeVisible()
    const pointer = await hand(page, true)
    const before = await look(page)
    await tap(pointer, await middle(page.locator('.slot[data-col=r0] .stack')))
    await tap(pointer, await middle(page.locator(whites)))
    await expect.poll(async () => (await look(page)).front).toBe(11)
    await expect(page.locator('[data-fly]')).toHaveCount(0)
    const [left, right] = await page
      .locator('.me .fore button')
      .evaluateAll(stacks =>
        stacks
          .map(stack => stack.getBoundingClientRect().toJSON() as DOMRect)
          .sort((a, b) => a.x - b.x)
      )
    await pointer.down({ x: (left.right + right.left) / 2, y: left.top + 4 })
    const pot = await middle(page.locator('.pot .heap'))
    await pointer.move({ x: pot.x, y: pot.y + ABOVE })
    expect((await look(page)).held).toBe(11)
    // The same hand cannot put a carried white back with another input.
    await page.keyboard.press('ArrowDown')
    expect((await look(page)).held).toBe(11)
    expect((await look(page)).stacks.w0).toBe(before.stacks.w0 - 1)
    await pointer.up()
    await expect(button(page, 'Fold')).toHaveCount(0)
    await expect.poll(async () => (await look(page)).front).toBe(0)
    const after = await look(page)
    expect(after.stacks.r0).toBe(before.stacks.r0 - 1)
    expect(after.stacks.w0).toBe(before.stacks.w0 - 1)
  }
)

// A tap is finished by the finger lifting, even when the browser has no chance to run a timeout before the next touch.
test(
  'finger.fast-taps-all-count: rapid taps finish without a timer',
  { tag },
  async ({ page }) => {
    await open(page, turn, 'en')
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    const pointer = await hand(page, true)
    const spot = await middle(page.locator(whites))
    for (let i = 1; i <= 3; i++) {
      await pointer.down(spot)
      expect((await look(page)).held).toBe(1)
      await pointer.up()
      expect((await look(page)).front).toBe(i)
      expect((await look(page)).held).toBe(0)
    }
  }
)

test(
  'finger.wobble-is-not-a-move: cancelled and slightly moved touches leave each chip where it belongs',
  { tag },
  async ({ page }) => {
    await open(page, turn, 'en')
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    const session = await page.context().newCDPSession(page)
    const spot = await middle(page.locator(whites))
    const before = await look(page)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [spot]
    })
    expect((await look(page)).held).toBe(1)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchCancel',
      touchPoints: []
    })
    expect((await look(page)).held).toBe(0)
    expect((await look(page)).front).toBe(before.front)
    expect((await look(page)).stacks).toEqual(before.stacks)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [spot]
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: spot.x + 3, y: spot.y + 2 }]
    })
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: []
    })
    expect((await look(page)).front).toBe(before.front + 1)
    expect((await look(page)).held).toBe(0)
  }
)
