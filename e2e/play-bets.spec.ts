// A paid bet and the chips the player's hand still controls.
import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import {
  betOutline,
  bottomOf,
  button,
  current,
  dragToCloth,
  expectTheRightChips,
  finishPaidChips,
  kept,
  middleOf,
  mine,
  openSolo,
  outlines,
  untilYouAreAsked,
  worthOf,
  yourTurn,
  type Seen
} from './solo.ts'
import { settle } from './table.ts'

const EVERYWHERE = ['@phone', '@laptop', '@firefox']

async function labelNearPaid(page: Parameters<typeof mine>[0], paid: Seen[]) {
  const box = (await page.locator('[data-for="did me"]').boundingBox())!
  const top = Math.min(...paid.map(chip => chip.top))
  const gap = top - box.y - box.height
  expect(gap).toBeGreaterThanOrEqual(0)
  expect(gap).toBeLessThan(paid[0].width / 2)
}

/** You have already paid two whites this round, then another player raises the price. */
function alreadyPaid(to: number) {
  const table = yourTurn()
  E.act(table, 'me', { k: 'raise', to: 2, c: [0, 0, 2] })
  E.act(table, current(table), { k: 'raise', to })
  while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
  return table
}

test(
  'cloth.apart-from-bet-spot: an existing bet and a call laid out have distinct chips and counts',
  { tag: EVERYWHERE },
  async ({ page }, info) => {
    const errors = await openSolo(page, alreadyPaid(13))
    await untilYouAreAsked(page)
    const paid = await mine(page, 'bet')
    const before = await kept(page)
    expect(worthOf(paid)).toBe(2)
    await expect(button(page, 'Call 11')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const clipped = await page
      .locator('[data-for^="name "], [data-for^="did "]')
      .evaluateAll(labels =>
        labels
          .filter(label => label.scrollWidth > label.clientWidth)
          .map(label => label.textContent)
      )
    expect(clipped).toEqual([])
    await page.screenshot({ path: info.outputPath('before-call.png') })
    const red = await dragToCloth(page, 'red')
    const white = await dragToCloth(page, 'white')
    const laid = await mine(page, 'cloth')
    expect(worthOf(laid)).toBe(11)
    expect(await mine(page, 'bet')).toEqual(paid)
    // Only the local hand has moved things. The rules and the other
    // player's view still see the original stocks and their paid two.
    expect(await kept(page)).toEqual(before)
    expect(E.view(await kept(page), '~0', () => true)).toEqual(
      E.view(before, '~0', () => true)
    )
    await expect(page.locator('[data-for="cloth"]')).toHaveText('11')
    await expect(page.locator('[data-for="did me"]')).toHaveText('Bet 2')
    await labelNearPaid(page, paid)
    await page.screenshot({ path: info.outputPath('paid2-staged11.png') })

    // A paid chip does not return. A staged chip does, with the same identity.
    await page.mouse.click(middleOf(paid[0]).x, middleOf(paid[0]).y)
    await settle(page)
    expect(await mine(page, 'bet')).toEqual(paid)
    const stagedWhite = laid.find(chip => chip.id === white.id)!
    await page.mouse.click(middleOf(stagedWhite).x, middleOf(stagedWhite).y)
    await settle(page)
    expect((await mine(page, 'stacks', 'white')).map(s => s.id)).toContain(
      white.id
    )
    expect(worthOf(await mine(page, 'cloth'))).toBe(10)
    await expect(button(page, 'Call 11')).toBeVisible()
    await dragToCloth(page, 'white')
    await expect(page.locator('[data-for="cloth"]')).toHaveText('11')
    const staged = await mine(page, 'cloth')
    const outlined = await outlines(page, 'bet:me')
    await button(page, 'Call 11').click()
    await finishPaidChips(page)
    const after = await mine(page, 'bet')
    expect(after.map(c => c.id).sort()).toEqual(
      [...paid, ...staged].map(c => c.id).sort()
    )
    expect(worthOf(after)).toBe(13)
    expect(
      E.view(await kept(page), '~0', () => true).hand!.seats.find(
        s => s.id === 'me'
      )!.bet
    ).toBe(13)
    expect(await mine(page, 'cloth')).toHaveLength(0)
    for (const chip of after.filter(c => staged.some(s => s.id === c.id)))
      expect(
        outlined.some(
          o =>
            Math.abs(o.left - chip.left) < 1 &&
            Math.abs(bottomOf(o) - bottomOf(chip)) < 1
        )
      ).toBe(true)
    expect(after.find(c => c.id === red.id)).toBeDefined()
    await labelNearPaid(page, after)
    await page.screenshot({ path: info.outputPath('paid13.png') })
    await expectTheRightChips(page)
    expect(errors).toEqual([])
  }
)

test(
  'cloth.to-spot-says-it: a raise laid out commits when carried to the paid bet spot',
  { tag: EVERYWHERE },
  async ({ page }) => {
    const errors = await openSolo(page, alreadyPaid(6))
    await untilYouAreAsked(page)
    const paid = await mine(page, 'bet')
    await dragToCloth(page, 'red')
    await dragToCloth(page, 'white')
    const laid = await mine(page, 'cloth')
    await expect(button(page, 'Raise to 13')).toBeVisible()
    const chip = middleOf(laid[0])
    await page.mouse.move(chip.x, chip.y)
    await page.mouse.down()
    await page.mouse.move(chip.x, chip.y - 20, { steps: 4 })
    const destination = middleOf(await betOutline(page))
    await page.mouse.move(destination.x, destination.y, { steps: 6 })
    await page.mouse.up()
    await finishPaidChips(page)
    const after = await mine(page, 'bet')
    expect(after.map(c => c.id).sort()).toEqual(
      [...paid, ...laid].map(c => c.id).sort()
    )
    expect(worthOf(after)).toBe(13)
    expect(await mine(page, 'cloth')).toHaveLength(0)
    expect(errors).toEqual([])
  }
)

for (const from of ['cloth', 'stacks'] as const)
  test(
    `cloth.to-spot-says-it: a partial call from ${from} previews and pays the same call`,
    { tag: EVERYWHERE },
    async ({ page }) => {
      const errors = await openSolo(page, alreadyPaid(13))
      await untilYouAreAsked(page)
      const paid = await mine(page, 'bet')
      const before = await kept(page)
      const red =
        from === 'cloth'
          ? await dragToCloth(page, 'red')
          : (await mine(page, 'stacks', 'red'))[0]
      const chip =
        from === 'cloth'
          ? middleOf((await mine(page, 'cloth', 'red'))[0])
          : { x: middleOf(red).x, y: red.top + red.height * 0.3 }
      await page.mouse.move(chip.x, chip.y)
      await page.mouse.down()
      await page.mouse.move(chip.x, chip.y - 20, { steps: 4 })
      const destination = middleOf(await betOutline(page))
      await page.mouse.move(destination.x, destination.y, { steps: 6 })
      await expect(
        page.locator('.buttons[data-preview=true]').getByRole('button', {
          name: 'Call 11'
        })
      ).toBeVisible()
      expect(await kept(page)).toEqual(before)
      const outlined = await outlines(page, 'bet:me')
      await page.mouse.up()
      await finishPaidChips(page)
      const after = await mine(page, 'bet')
      expect(worthOf(after)).toBe(13)
      expect(after.map(c => c.id)).toEqual(
        expect.arrayContaining([...paid.map(c => c.id), red.id])
      )
      expect(await mine(page, 'cloth')).toHaveLength(0)
      for (const chip of after.filter(c => !paid.some(p => p.id === c.id)))
        expect(
          outlined.some(
            o =>
              Math.abs(o.left - chip.left) < 1 &&
              Math.abs(bottomOf(o) - bottomOf(chip)) < 1
          )
        ).toBe(true)
      await expectTheRightChips(page)
      expect(errors).toEqual([])
    }
  )
