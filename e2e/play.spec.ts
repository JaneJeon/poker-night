// Single player, played with a mouse and with a finger: whole hands against the bots, and what can be done with chips on the way.
// More hands: HANDS=10 npx playwright test play
import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand } from './hand.ts'
import {
  betOutline,
  button,
  expectTheRightChips,
  kept,
  middleOf,
  mine,
  openSolo,
  pickTwo,
  things,
  untilYouAreAsked,
  worthOf,
  type Kind
} from './solo.ts'
import { settle } from './table.ts'

const HANDS = Number(process.env.HANDS ?? 2)
const EVERYWHERE = ['@phone', '@laptop', '@firefox']

/** Takes the top chip of one of your stacks with the mouse and carries it onto your bet place. */
async function dragToBet(page: Page, kind: Kind) {
  const [top] = await mine(page, 'stacks', kind)
  await page.mouse.move(middleOf(top).x, top.top + top.height * 0.3)
  await page.mouse.down()
  await page.mouse.move(middleOf(top).x, top.top - 20, { steps: 4 })
  const place = middleOf(await betOutline(page))
  await page.mouse.move(place.x, place.y, { steps: 6 })
  await page.mouse.up()
  await settle(page)
  return top
}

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

/** Your turn in round 2, and nobody has bet. */
function yourTurn() {
  const table = E.newTable()
  for (const [id, name] of PEOPLE) E.sit(table, id, name)
  E.deal(table, n => n - 1, 0, 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  while (!table.hand!.due) check(table)
  E.nextCard(table)
  while (current(table) !== 'me') check(table)
  return table
}
const PEOPLE = [
  ['me', '~me'],
  ['~0', '~1'],
  ['~1', '~2'],
  ['~2', '~3']
]
const current = (table: E.Table) => table.hand!.seats[table.hand!.turn].id
const check = (table: E.Table) => E.act(table, current(table), { k: 'check' })

test(
  'betspot.said-moves-nothing: chips laid out on your bet place stay there when you say the bet',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    const red = await dragToBet(page, 'red')
    const white = await dragToBet(page, 'white')
    const laid = await mine(page, 'cloth')
    expect(laid.map(s => s.id).sort()).toEqual([red.id, white.id].sort())
    await button(page, 'Bet 11').click()
    await page.clock.runFor(400)
    const said = (await things(page)).filter(s => s.at === 'bet')
    for (const chip of laid)
      expect(said.find(s => s.id === chip.id)).toMatchObject({
        left: chip.left,
        top: chip.top
      })
    expect(errors).toEqual([])
  }
)

test(
  'outline.is-where-it-lands: a call lies where its outline stood',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const table = yourTurn()
    check(table)
    E.act(table, current(table), { k: 'raise', to: 3, c: [0, 0, 3] })
    while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
    const errors = await openSolo(page, table)
    await untilYouAreAsked(page)
    const outline = await betOutline(page)
    await button(page, 'Call 3').click()
    await page.clock.runFor(400)
    await page.evaluate(() => document.getAnimations().forEach(a => a.finish()))
    const paid = await mine(page, 'bet')
    const last = paid.at(-1)!
    expect(Math.abs(last.left - outline.left)).toBeLessThan(1)
    expect(Math.abs(last.top + last.height - bottomOf(outline))).toBeLessThan(1)
    expect(worthOf(paid)).toBe(3)
    expect(errors).toEqual([])
  }
)
const bottomOf = (s: { top: number; height: number }) => s.top + s.height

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
    const place = middleOf(await betOutline(page))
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
