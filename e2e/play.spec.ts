// Single player, played with a mouse and with a finger: whole hands against the bots, and what can be done with chips on the way.
// More hands: HANDS=10 npx playwright test play
import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { hand } from './hand.ts'
import {
  betOutline,
  button,
  expectTheRightChips,
  kept,
  middleOf,
  mine,
  openSolo,
  outlines,
  pickTwo,
  things,
  untilYouAreAsked,
  worthOf,
  type Kind,
  type Seen
} from './solo.ts'
import { settle } from './table.ts'

const HANDS = Number(process.env.HANDS ?? 2)
const EVERYWHERE = ['@phone', '@laptop', '@firefox']

/** Takes the top chip of one of your stacks with the mouse and carries it to where `place` says, once it's in your hand. */
async function carry(page: Page, kind: Kind, place: () => Promise<Seen>) {
  const [top] = await mine(page, 'stacks', kind)
  await page.mouse.move(middleOf(top).x, top.top + top.height * 0.3)
  await page.mouse.down()
  await page.mouse.move(middleOf(top).x, top.top - 20, { steps: 4 })
  const { x, y } = middleOf(await place())
  await page.mouse.move(x, y, { steps: 6 })
  await page.mouse.up()
  await settle(page)
  return top
}
const dragToBet = (page: Page, kind: Kind) =>
  carry(page, kind, () => betOutline(page))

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
      const says = await goesOn.locator('.button-label').innerText()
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
  'reload.stays: the old single player hand carries on in React',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const table = yourTurn()
    const room = new Room()
    room.t = table
    room.playerOf = { me: 'me' }
    const old = JSON.stringify({ v: 7, text: room.text() })
    await page.addInitScript(text => {
      if (!localStorage.getItem('solo2')) localStorage.setItem('solo2', text)
    }, old)
    const errors = await openSolo(page, undefined, '?as=2')
    await expect(button(page, 'Check')).toBeVisible()
    expect(await kept(page)).toEqual(table)
    await expectTheRightChips(page)
    await button(page, 'Check').click()
    // Wait for the bots to finish so nobody can bet between snapshots.
    await untilYouAreAsked(page)
    const after = await kept(page)
    expect(after.hand!.n).toBeGreaterThan(table.hand!.n)
    await page.reload()
    await expect(page.locator('.thing')).toHaveCount(212)
    await untilYouAreAsked(page)
    const cameBack = await kept(page)
    expect(cameBack).toEqual(after)
    await expectTheRightChips(page)
    expect(await page.evaluate(() => localStorage.getItem('solo2'))).toBe(old)
    expect(
      await page.evaluate(() => localStorage.getItem('react-solo'))
    ).toBeNull()
    expect(errors).toEqual([])
  }
)

test(
  'reload.stays: a hand saved by the first React build carries on',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const table = yourTurn()
    const old = JSON.stringify({ table, wants: null })
    await page.addInitScript(text => {
      if (!localStorage.getItem('solo')) localStorage.setItem('solo', text)
    }, old)
    const errors = await openSolo(page)
    expect(await kept(page)).toEqual(table)
    await expect(button(page, 'Check')).toBeVisible()
    await expectTheRightChips(page)
    expect(await page.evaluate(() => localStorage.getItem('solo'))).toBe(old)
    // The old client appends any profile name to "solo". Even "solo-react"
    // belongs to the old client, for the profile named "-react".
    const other = await page.context().newPage()
    const otherErrors = await openSolo(other, undefined, '?as=-react')
    expect((await kept(other)).hand).toBeNull()
    expect(await kept(page)).toEqual(table)
    expect(otherErrors).toEqual([])
    expect(errors).toEqual([])
  }
)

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
    const paper = menu.getByRole('table', { name: 'Scores' })
    await expect(paper.getByRole('rowheader')).toHaveText([
      'You',
      'Bot 1',
      'Bot 2',
      'Bot 3'
    ])
    const amounts = ['303', '+3', '299', '−1', '299', '−1', '299', '−1']
    await expect(paper.locator('tbody td')).toHaveText(amounts)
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
    const koreanPaper = menu.getByRole('table', { name: '점수' })
    await expect(koreanPaper.getByRole('rowheader')).toHaveText([
      '나',
      '컴퓨터 1',
      '컴퓨터 2',
      '컴퓨터 3'
    ])
    await expect(koreanPaper.locator('tbody td')).toHaveText(amounts)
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
