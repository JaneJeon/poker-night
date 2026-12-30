// Single player, played with a mouse and with a finger: whole hands against the bots, and what can be done with chips on the way.
// More hands: HANDS=10 npx playwright test play
import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand } from './hand.ts'
import {
  betOutline,
  bottomOf,
  carry,
  check,
  current,
  dragToCloth,
  PEOPLE,
  yourTurn,
  button,
  clothOutline,
  expectTheRightChips,
  finishPaidChips,
  kept,
  middleOf,
  mine,
  openSolo,
  outlines,
  pickTwo,
  things,
  untilYouAreAsked,
  worthOf,
  type Seen
} from './solo.ts'
import { settle } from './table.ts'

const HANDS = Number(process.env.HANDS ?? 2)
const EVERYWHERE = ['@phone', '@laptop', '@firefox']

test(
  'whole hands against the bots',
  { tag: EVERYWHERE },
  async ({ page }, info) => {
    test.setTimeout(HANDS * 60_000)
    const errors = await openSolo(page)
    const chips = E.total(await kept(page))
    const story: string[] = []
    let hands = 0
    for (let i = 0; i < 200 && hands < HANDS; i++) {
      await untilYouAreAsked(page)
      await expectTheRightChips(page)
      expect(E.total(await kept(page)), story.at(-1)).toEqual(chips)
      if (await page.getByText('Pick two', { exact: true }).count()) {
        await pickTwo(page)
        story.push('picked two')
        continue
      }
      const goesOn = page.locator('.buttons [data-side=middle] button')
      const says = await goesOn.innerText()
      story.push(says)
      if (says === 'Next hand') hands++
      await goesOn.click()
      await settle(page)
    }
    await info.attach('what happened', { body: story.join('\n') })
    expect(errors).toEqual([])
    expect(hands).toBe(HANDS)
  }
)

test(
  'cloth.apart-from-bet-spot: the same chips move onto your bet spot when you say them',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    const red = await dragToCloth(page, 'red')
    const white = await dragToCloth(page, 'white')
    const laid = await mine(page, 'cloth')
    expect(laid.map(s => s.id).sort()).toEqual([red.id, white.id].sort())
    await button(page, 'Bet 11').click()
    await finishPaidChips(page)
    const said = (await things(page)).filter(s => s.at === 'bet')
    for (const chip of laid) {
      const paid = said.find(s => s.id === chip.id)!
      expect(paid).toBeDefined()
      expect(Math.abs(paid.left - chip.left)).toBeGreaterThan(chip.width)
    }
    expect(errors).toEqual([])
  }
)

/** Your empty bet spot awaits three white chips. */
function oweThree() {
  const table = yourTurn()
  check(table)
  E.act(table, current(table), { k: 'raise', to: 3, c: [0, 0, 3] })
  while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
  return table
}

test(
  'outline.is-where-it-lands: a call lies where its outline stood',
  { tag: EVERYWHERE },
  async ({ page }, info) => {
    const errors = await openSolo(page, oweThree())
    await untilYouAreAsked(page)
    const outline = await betOutline(page)
    const count = page.locator('[data-for="did me"]')
    await expect(count).toHaveText('3')
    const label = (await count.boundingBox())!
    const awaited = (await page
      .locator('.chip-outline[data-place="bet:me"] > svg')
      .boundingBox())!
    const gap = awaited.y - label.y - label.height
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThan(outline.width / 2)
    expect(
      Math.abs(label.x + label.width / 2 - awaited.x - awaited.width / 2)
    ).toBeLessThan(1)
    await page.screenshot({ path: info.outputPath('call3-awaited.png') })

    // A red chip offers a raise. The Call count belongs only to the awaited outline.
    const [red] = await mine(page, 'stacks', 'red')
    const grip = { x: middleOf(red).x, y: red.top + red.height * 0.3 }
    await page.mouse.move(grip.x, grip.y)
    await page.mouse.down()
    await page.mouse.move(grip.x, red.top - 20, { steps: 4 })
    await expect(page.locator('.thing[data-at="fingers"]')).toHaveCount(1)
    const offered = page.locator('.chip-outline[data-place="bet:me"] > svg')
    await expect(offered.locator('path[stroke="#a51d2a"]')).toHaveCount(1)
    await expect(count).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('call3-carrying-red.png') })
    const cloth = middleOf(await clothOutline(page))
    await page.mouse.move(cloth.x, cloth.y, { steps: 6 })
    await page.mouse.up()
    await settle(page)
    await expect(button(page, 'Raise to 10')).toBeVisible()
    await expect(count).toHaveCount(0)
    await expect(offered).toHaveCount(0)
    await expect(page.locator('[data-for="cloth"]')).toHaveText('10')
    const [laid] = await mine(page, 'cloth', 'red')
    expect(laid.id).toBe(red.id)
    await page.screenshot({ path: info.outputPath('call3-staged-red.png') })
    await page.mouse.click(middleOf(laid).x, middleOf(laid).y)
    await settle(page)
    await expect(count).toHaveText('3')
    expect((await count.boundingBox())!.x).toBeCloseTo(label.x, 0)
    expect((await count.boundingBox())!.y).toBeCloseTo(label.y, 0)

    await button(page, 'Call 3').click()
    await finishPaidChips(page)
    const paid = await mine(page, 'bet')
    const last = paid.at(-1)!
    expect(Math.abs(last.left - outline.left)).toBeLessThan(1)
    expect(Math.abs(last.top + last.height - bottomOf(outline))).toBeLessThan(1)
    expect(worthOf(paid)).toBe(3)
    await page.screenshot({ path: info.outputPath('call3-paid.png') })
    expect(errors).toEqual([])
  }
)
test(
  'outline.is-where-it-lands: the red chip commits a raise without a stale Call count',
  { tag: EVERYWHERE },
  async ({ page }, info) => {
    const errors = await openSolo(page, oweThree())
    await untilYouAreAsked(page)
    const [red] = await mine(page, 'stacks', 'red')
    const grip = { x: middleOf(red).x, y: red.top + red.height * 0.3 }
    await page.mouse.move(grip.x, grip.y)
    await page.mouse.down()
    await page.mouse.move(grip.x, red.top - 20, { steps: 4 })
    const destination = middleOf(await betOutline(page))
    await page.mouse.move(destination.x, destination.y, { steps: 6 })
    await expect(page.locator('[data-for="did me"]')).toHaveCount(0)
    const preview = page
      .locator('.buttons')
      .getByRole('button', { name: 'Raise to 10' })
    await expect(preview).toBeVisible()
    await expect(preview).toBeDisabled()
    await page.screenshot({ path: info.outputPath('call3-raise-offer.png') })
    await page.mouse.up()
    await finishPaidChips(page)
    const paid = await mine(page, 'bet')
    expect(paid.map(c => c.id)).toEqual([red.id])
    expect(worthOf(paid)).toBe(10)
    await expect(page.locator('[data-for="did me"]')).not.toHaveText('3')
    await page.screenshot({ path: info.outputPath('call3-raised.png') })
    expect(errors).toEqual([])
  }
)

test(
  'finger.deeper-brings-more: a finger run down a stack takes what is above it to the bet place',
  { tag: '@finger' },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    const finger = await hand(page, true)
    const [top] = await mine(page, 'stacks', 'white')
    const at = { x: middleOf(top).x, y: top.top + top.height * 0.4 }
    await finger.down(at)
    const held = async () =>
      (await things(page)).filter(s => s.at === 'fingers')
    for (let i = 0; i < 90 && (await held()).length < 5; i++) {
      at.y++
      await finger.move(at)
    }
    await page.clock.runFor(5000)
    expect(await held()).toHaveLength(5)
    const up = { x: at.x, y: at.y - 60 }
    await finger.move(up)
    const place = middleOf(await clothOutline(page))
    await finger.move({ x: place.x, y: place.y + 54 })
    await finger.up()
    await settle(page)
    expect(worthOf(await mine(page, 'cloth'))).toBe(5)
    await button(page, 'Bet 5').tap()
    await settle(page)
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)

test(
  'turn.fold-when-free: you can fold when you could check, and the hand goes on without you',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    await expect(button(page, 'Check')).toBeVisible()
    await button(page, 'Fold').click()
    await untilYouAreAsked(page)
    expect(await mine(page, 'folded')).not.toHaveLength(0)
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)

test(
  'hand.all-in: everybody puts everything in, the cards decide, and whoever has nothing left can start over',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const table = yourTurn()
    check(table)
    const most = E.options(table, current(table))!.max
    E.act(table, current(table), { k: 'raise', to: most })
    while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
    const errors = await openSolo(page, table)
    await untilYouAreAsked(page)
    await button(page, 'All in 299').click()
    await settle(page)
    await expectTheRightChips(page)
    const startOver = button(page, 'Start over')
    for (let i = 0; i < 40 && !(await startOver.count()); i++) {
      if (await button(page, 'Deal').count()) await button(page, 'Deal').click()
      await settle(page)
    }
    const { players } = await kept(page)
    expect(players.map(p => p.chips).sort((a, b) => b - a)).toEqual([
      1200, 0, 0, 0
    ])
    await expectTheRightChips(page)
    await startOver.click()
    await settle(page)
    expect((await kept(page)).players.map(p => p.chips)).toEqual([
      300, 300, 300, 300
    ])
    await expectTheRightChips(page)
    await expect(button(page, 'Deal')).toBeVisible()
    expect(errors).toEqual([])
  }
)

/** You bet 11 and everybody else folded, so the pile lies in front of you. */
function youWon() {
  const table = yourTurn()
  E.act(table, 'me', { k: 'raise', to: 11 })
  while (!table.hand!.over) E.act(table, current(table), { k: 'fold' })
  return table
}

test(
  'practice scores stay the same when you change language in the menu',
  { tag: EVERYWHERE },
  async ({ page }, info) => {
    const errors = await openSolo(page, youWon())
    const before = await kept(page)
    const lines = page.getByRole('button', { name: 'Menu' })
    const menu = page.getByRole('dialog')
    await lines.click()
    const paper = menu.getByRole('table', { name: 'Won so far' })
    await expect(paper.getByRole('row')).toHaveText([
      'You+3',
      'Bot 1−1',
      'Bot 2−1',
      'Bot 3−1'
    ])
    await expect(
      menu.getByRole('button', { name: 'Send the link' })
    ).toHaveCount(0)
    for (const name of ['Start over', 'Order of hands', 'Leave', 'Close'])
      await expect(menu.getByRole('button', { name })).toBeInViewport()
    await info.attach('Practice scores in English', {
      body: await page.screenshot(),
      contentType: 'image/png'
    })
    await menu.getByRole('radio', { name: '한국어' }).click()
    await expect(
      menu.getByRole('table', { name: '지금까지 딴 칩' }).getByRole('row')
    ).toHaveText(['나+3', '컴퓨터 1−1', '컴퓨터 2−1', '컴퓨터 3−1'])
    for (const name of ['처음부터 다시', '족보', '나가기', '닫기'])
      await expect(menu.getByRole('button', { name })).toBeInViewport()
    await info.attach('Practice scores in Korean', {
      body: await page.screenshot(),
      contentType: 'image/png'
    })
    await menu.getByRole('button', { name: '닫기' }).click()
    await expect(menu).toHaveCount(0)
    expect(await kept(page)).toEqual(before)
    expect(errors).toEqual([])
  }
)

test(
  'won.touch-stacks-it: a touch puts what you won onto your stacks, and the next hand begins',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, youWon())
    await untilYouAreAsked(page)
    const won = await mine(page, 'won')
    expect(worthOf(won)).toBe(4)
    const { x, y } = middleOf(won[0])
    await page.mouse.click(x, y)
    await settle(page)
    expect(await mine(page, 'won')).toHaveLength(0)
    expect(worthOf(await mine(page, 'stacks'))).toBe(303)
    await button(page, 'Next hand').click()
    await untilYouAreAsked(page)
    await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)

/** Between two hands. Mom has lost everything to you. */
function momIsOut() {
  const table = E.newTable()
  for (const [id, name] of PEOPLE) E.sit(table, id, name)
  const [me, mom] = table.players
  me.has = E.plus(me.has, mom.has)
  me.chips = E.worth(me.has)
  mom.has = E.NONE
  mom.chips = 0
  return table
}
const farthest = (l: Seen[]) => l.sort((a, b) => a.top - b.top)[0]

test(
  'lend.onto-the-outline: a chip carried onto the outline of somebody without chips is lent',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, momIsOut())
    await untilYouAreAsked(page)
    const [stood] = await outlines(page)
    await carry(page, 'black', () => Promise.resolve(stood))
    const { players } = await kept(page)
    expect(players.find(p => p.id === '~0')!.has).toEqual([1, 0, 0])
    expect(players.find(p => p.id === 'me')!.chips).toBe(550)
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)

test(
  'exchange.with-a-person: a black carried onto somebody’s stacks brings back its worth in small chips',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page)
    await untilYouAreAsked(page)
    const black = await carry(page, 'black', async () =>
      farthest((await things(page)).filter(s => s.at === 'stacks'))
    )
    const after = await things(page)
    const theirs = after.find(s => s.id === black.id)!
    expect(theirs.at).toBe('stacks')
    expect(theirs.top).toBeLessThan(black.top - 100)
    expect(worthOf(await mine(page, 'stacks'))).toBe(300)
    expect((await kept(page)).players[0].has[0]).toBe(3)
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)
