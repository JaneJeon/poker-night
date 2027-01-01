import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { dice } from '../test/app/evening.ts'
import { hand } from './hand.ts'
import {
  current,
  finishPaidChips,
  kept,
  middleOf,
  mine,
  outlines,
  PEOPLE,
  things,
  worthOf
} from './solo.ts'
import { settle } from './table.ts'

function beforeYourTurn() {
  const table = E.newTable()
  for (const [id, name] of PEOPLE) E.sit(table, id, name)
  E.deal(table, dice(2), 0, 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  E.act(table, current(table), { k: 'raise', to: 4, c: [0, 0, 4] })
  while (!table.hand!.due) E.act(table, current(table), { k: 'call' })
  E.nextCard(table)
  expect(current(table)).toBe('~2')
  return table
}

async function heapChips(page: Page) {
  return (await things(page)).filter(c => c.at === 'heap')
}

async function carryRedToHeap(page: Page) {
  const heap = await heapChips(page)
  const center = {
    x:
      (Math.min(...heap.map(c => c.left)) +
        Math.max(...heap.map(c => c.left + c.width))) /
      2,
    y:
      (Math.min(...heap.map(c => c.top)) +
        Math.max(...heap.map(c => c.top + c.height))) /
      2
  }
  const finger = await hand(page, true)
  const [red] = await mine(page, 'stacks', 'red')
  const start = { x: middleOf(red).x, y: red.top + red.height * 0.3 }
  await finger.down(start)
  await finger.move({ x: start.x, y: start.y - 60 })
  await finger.move({ x: center.x, y: center.y + 54 })
  await page.clock.runFor(20)
  expect(
    (await things(page)).filter(c => c.at === 'fingers').map(c => c.id)
  ).toEqual([red.id])
  return { finger, red, heap }
}

async function liftedWhites(
  page: Page,
  before: Awaited<ReturnType<typeof heapChips>>
) {
  await page.locator('.thing[data-at="heap"]').evaluateAll(chips => {
    for (const chip of chips)
      for (const animation of chip.getAnimations()) animation.finish()
  })
  const after = await heapChips(page)
  return after
    .filter(chip =>
      before.some(
        old => old.id === chip.id && old.top - chip.top > chip.width * 0.2
      )
    )
    .map(c => c.id)
    .sort()
}

test(
  'pile.outline-says-which: an entered heap exchange stays a quote through your turn; a new entry is a bet',
  { tag: '@finger' },
  async ({ page }, info) => {
    const table = beforeYourTurn()
    await page.addInitScript(
      data => localStorage.setItem('react-solo', data),
      JSON.stringify({
        table,
        wants: {
          when: `${table.hand!.no} ${table.hand!.n}`,
          move: { k: 'check' }
        }
      })
    )
    const time = new Date()
    await page.clock.install({ time })
    await page.clock.pauseAt(new Date(time.getTime() + 1000))
    await page.goto('/solo')
    await page.clock.runFor(40)
    await expect(page.locator('.thing')).toHaveCount(212)
    await expect(page.locator('[data-for="heap"]')).toHaveText('20')
    expect(current(await kept(page))).toBe('~2')
    const off = await carryRedToHeap(page)
    const returns = await liftedWhites(page, off.heap)
    await expect(page.locator('.buttons')).toContainText(
      'Exchange with the pile'
    )
    await expect(page.locator('[data-for="has me"]')).toHaveText('285')
    await page.screenshot({ path: info.outputPath('off-turn.png') })
    expect(returns).toHaveLength(10)
    expect(await outlines(page, 'heap')).toHaveLength(1)
    expect(await outlines(page, 'bet:me')).toHaveLength(0)
    await page.clock.runFor(3500)
    expect(current(await kept(page))).toBe('me')
    expect(
      (await things(page)).filter(c => c.at === 'fingers').map(c => c.id)
    ).toEqual([off.red.id])
    expect(await liftedWhites(page, off.heap)).toEqual(returns)
    expect(await outlines(page, 'heap')).toHaveLength(1)
    await expect(page.locator('.buttons')).toContainText(
      'Exchange with the pile'
    )
    await expect(page.locator('[data-for="has me"]')).toHaveText('285')
    await page.screenshot({ path: info.outputPath('held-through-turn.png') })
    await off.finger.up()
    await settle(page)
    const after = await heapChips(page)
    expect(worthOf(after)).toBe(20)
    expect(after.map(c => c.id)).toContain(off.red.id)
    expect((await mine(page, 'stacks')).map(c => c.id)).toEqual(
      expect.arrayContaining(returns)
    )
    expect((await kept(page)).hand!.pot).toEqual([0, 1, 10])
    await expect(page.locator('[data-for="has me"]')).toHaveText('295')
    await page.screenshot({ path: info.outputPath('exchange-landed.png') })
    const on = await carryRedToHeap(page)
    expect(await outlines(page, 'bet:me')).toHaveLength(1)
    expect(await outlines(page, 'heap')).toHaveLength(0)
    expect(await liftedWhites(page, on.heap)).toHaveLength(0)
    await expect(page.locator('.buttons')).toContainText('Bet 10')
    await page.screenshot({ path: info.outputPath('on-turn.png') })
    await on.finger.up()
    await finishPaidChips(page)
    const bet = await mine(page, 'bet')
    expect(bet.map(c => c.id)).toContain(on.red.id)
    expect(worthOf(bet)).toBe(10)
    expect(worthOf(await heapChips(page))).toBe(20)
    await expect(page.locator('[data-for="heap"]')).toHaveText('20')
    await page.screenshot({ path: info.outputPath('wager-landed.png') })
  }
)
