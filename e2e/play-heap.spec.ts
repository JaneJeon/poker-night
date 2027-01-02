import { expect, test, type Page, type TestInfo } from '@playwright/test'
import * as E from '../src/engine.ts'
import {
  button,
  clothOutline,
  current,
  dragToCloth,
  finishPaidChips,
  middleOf,
  PEOPLE,
  kept,
  mine,
  openSolo,
  things,
  untilYouAreAsked,
  worthOf,
  yourTurn
} from './solo.ts'
import { settle } from './table.ts'
import { hand } from './hand.ts'

// The heap count sits beside its actual occupied ground, including while bets are still at the seats.
async function inspect(page: Page, n: number, name: string, info: TestInfo) {
  const heap = (await things(page)).filter(c => c.at === 'heap')
  const label = page.locator('[data-for="heap"]')
  await expect(label).toHaveText(String(n))
  expect(worthOf(heap)).toBe(n)
  const box = (await label.boundingBox())!
  const right = Math.max(...heap.map(c => c.left + c.width))
  const top = Math.min(...heap.map(c => c.top))
  const bottom = Math.max(...heap.map(c => c.top + c.height))
  const gap = box.x - right
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(gap).toBeLessThan(heap[0].width / 2)
  expect(box.y + box.height / 2).toBeGreaterThan(top)
  expect(box.y + box.height / 2).toBeLessThan(bottom)
  expect(box.x + box.width).toBeLessThan(page.viewportSize()!.width)
  expect(
    await label.evaluate(e => e.scrollWidth - e.clientWidth)
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: info.outputPath(`${name}.png`) })
  return heap.map(c => c.id).sort()
}

test(
  'heap.number-is-the-heap, word.stands-by-its-thing: mobile paid spots and gathering',
  { tag: ['@phone', '@finger'] },
  async ({ page }, info) => {
    const table = yourTurn()
    E.act(table, 'me', { k: 'raise', to: 2, c: [0, 0, 2] })
    E.act(table, current(table), { k: 'raise', to: 13 })
    while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
    const errors = await openSolo(page, table)
    const antes = await inspect(page, 4, 'paid2', info)
    const countBox = await page.locator('[data-for="heap"]').boundingBox()
    for (const kind of ['red', 'white'] as const) {
      if (info.project.name === 'finger') {
        const finger = await hand(page, true)
        const [chip] = await mine(page, 'stacks', kind)
        const start = { x: middleOf(chip).x, y: chip.top + chip.height * 0.3 }
        await finger.down(start)
        await finger.move({ x: start.x, y: start.y - 60 })
        const where = middleOf(await clothOutline(page))
        await finger.move({ x: where.x, y: where.y + 54 })
        await finger.up()
        await settle(page)
      } else await dragToCloth(page, kind)
    }
    expect(worthOf(await mine(page, 'cloth'))).toBe(11)
    expect(await inspect(page, 4, 'staged11', info)).toEqual(antes)
    await button(page, 'Call 11').click()
    await finishPaidChips(page)
    expect(await inspect(page, 4, 'paid13', info)).toEqual(antes)
    await settle(page)
    expect(await inspect(page, 4, 'after-call', info)).toEqual(antes)
    await expect(button(page, 'Deal')).toBeVisible()
    const paid = (await things(page)).filter(c => c.at === 'bet')
    expect(worthOf(paid)).toBe(52)
    await page.clock.pauseAt(
      new Date(await page.evaluate(() => Date.now() + 1000))
    )
    const deal = (await button(page, 'Deal').boundingBox())!
    await page.mouse.click(deal.x + deal.width / 2, deal.y + deal.height / 2)
    await page.clock.runFor(60)
    await expect(page.locator('[data-for="heap"]')).toHaveText('4')
    expect(await page.locator('[data-for="heap"]').boundingBox()).toEqual(
      countBox
    )
    await page.screenshot({ path: info.outputPath('gathering.png') })
    await settle(page)
    expect(await inspect(page, 56, 'gathered', info)).toEqual(
      [...antes, ...paid.map(c => c.id)].sort()
    )
    // Gathering ends before the last card has landed at every seat.
    // Once betting can begin, no newly dealt back may cover a public face.
    await untilYouAreAsked(page)
    await settle(page)
    await expect(
      page.locator('.thing[data-at="open"] .card[data-side="face"]')
    ).toHaveCount(16)
    await expect(
      page.locator('.thing[data-at="hidden"] .card[data-side="back"]')
    ).toHaveCount(12)
    const cards = (await things(page)).filter(c => c.id.startsWith('card'))
    for (const back of cards.filter(c => c.at === 'hidden'))
      for (const face of cards.filter(c => c.at === 'open')) {
        const overlaps =
          back.left < face.left + face.width &&
          back.left + back.width > face.left &&
          back.top < face.top + face.height &&
          back.top + back.height > face.top
        if (overlaps) expect(back.z).toBeLessThan(face.z)
      }
    await page.screenshot({ path: info.outputPath('last-round-resting.png') })
    expect(errors).toEqual([])
  }
)

/** The first round's 400 in the heap, then 600 paid in round two. */
function largeHeap() {
  const table = E.newTable()
  for (const [id, name] of PEOPLE) E.sit(table, id, name)
  E.deal(table, n => n - 1, 0, 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  E.act(table, current(table), { k: 'raise', to: 4, c: [0, 0, 4] })
  for (const to of [8, 16, 32, 68, 99])
    E.act(table, current(table), { k: 'raise', to })
  while (!table.hand!.due) E.act(table, current(table), { k: 'call' })
  E.nextCard(table)
  E.act(table, current(table), { k: 'raise', to: 150, c: [3, 0, 0] })
  while (!table.hand!.due) E.act(table, current(table), { k: 'call' })
  return table
}

test.describe('compact phone', () => {
  test.use({ viewport: { width: 375, height: 553 } })
  test(
    'word.stands-by-its-thing: a large heap keeps its count clear',
    { tag: ['@phone', '@finger'] },
    async ({ page }, info) => {
      const errors = await openSolo(page, largeHeap())
      const before = await inspect(page, 400, 'large', info)
      const paid = (await things(page)).filter(c => c.at === 'bet')
      expect(worthOf(paid)).toBe(600)
      await button(page, 'Deal').click()
      await settle(page)
      expect(await inspect(page, 1000, 'large-gathered', info)).toEqual(
        [...before, ...paid.map(c => c.id)].sort()
      )
      expect(errors).toEqual([])
    }
  )

  test(
    'heap.number-is-the-heap: the entire pile is gathered, won and collected',
    { tag: ['@phone', '@finger'] },
    async ({ page }, info) => {
      const table = largeHeap()
      E.nextCard(table)
      E.act(table, current(table), { k: 'check' })
      E.act(table, current(table), { k: 'raise', to: 50, c: [1, 0, 0] })
      while (current(table) !== 'me')
        E.act(table, current(table), { k: 'call' })
      const errors = await openSolo(page, table)
      const heap = await inspect(page, 1000, 'last-call', info)
      const paid = (await things(page)).filter(c => c.at === 'bet')
      const [last] = await mine(page, 'stacks', 'black')
      expect(worthOf(paid)).toBe(150)
      await page.clock.pauseAt(
        new Date(await page.evaluate(() => Date.now() + 1000))
      )
      const call = (await button(page, 'All in 50').boundingBox())!
      await page.mouse.click(call.x + call.width / 2, call.y + call.height / 2)
      // The paid chip lands, the whole pile gathers, then the cards are read.
      await page.clock.runFor(2000)
      await page.locator('.thing[data-at="heap"]').evaluateAll(chips => {
        for (const chip of chips)
          for (const animation of chip.getAnimations()) animation.finish()
      })
      const expected = [...heap, ...paid.map(c => c.id), last.id].sort()
      expect(await inspect(page, 1200, 'whole-heap', info)).toEqual(expected)
      await page.clock.runFor(4000)
      await settle(page)
      const won = await mine(page, 'won')
      expect(worthOf(won)).toBe(1200)
      expect(won.map(c => c.id).sort()).toEqual(expected)
      await expect(page.locator('[data-for="heap"]')).toHaveCount(0)
      await expect(page.locator('[data-for="won me"]')).toHaveText('Won 1200')
      await page.screenshot({ path: info.outputPath('won.png') })
      const top = middleOf(won[0])
      await page.mouse.click(top.x, top.y)
      await settle(page)
      expect(await mine(page, 'won')).toHaveLength(0)
      expect(worthOf(await mine(page, 'stacks'))).toBe(1200)
      expect((await mine(page, 'stacks')).map(c => c.id).sort()).toEqual(
        expected
      )
      await expect(page.locator('[data-for="won me"]')).toHaveText('Won 1200')
      expect((await kept(page)).hand!.over!.stacked).toContain('me')
      await page.screenshot({ path: info.outputPath('collected.png') })
      expect(errors).toEqual([])
    }
  )
})
