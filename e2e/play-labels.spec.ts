// Words on a wide table stay beside the things they describe.
import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import {
  check,
  current,
  openSolo,
  PEOPLE,
  things,
  untilYouAreAsked,
  yourTurn
} from './solo.ts'

const LAPTOP = ['@laptop', '@firefox']

test(
  'other.checked-by-name: checks stand by each name',
  { tag: LAPTOP },
  async ({ page }, info) => {
    const table = yourTurn()
    while (!table.hand!.due) check(table)
    const errors = await openSolo(page, table)
    await untilYouAreAsked(page)
    for (const [who] of PEOPLE) {
      const label = page.locator(`[data-for="did ${who}"]`)
      await expect(label).toHaveText('Checked')
      const name = (await page
        .locator(`[data-for="name ${who}"]`)
        .boundingBox())!
      const word = (await label.boundingBox())!
      expect(Math.abs(word.y - name.y)).toBeLessThan(name.height / 2)
      expect(word.x - name.x - name.width).toBeLessThan(name.height * 2)
    }
    await page.evaluate(() => document.fonts.ready)
    const clipped = await page
      .locator('[data-for^="name "]')
      .evaluateAll(labels =>
        labels
          .filter(label => label.scrollWidth > label.clientWidth)
          .map(label => label.textContent)
      )
    expect(clipped).toEqual([])
    await page.screenshot({ path: info.outputPath('checked.png') })
    expect(errors).toEqual([])
  }
)

test(
  'fold.cards-stay-folded: the word stays with the folded cards',
  { tag: LAPTOP },
  async ({ page }, info) => {
    const table = yourTurn()
    check(table)
    const folded = current(table)
    E.act(table, folded, { k: 'fold' })
    E.act(table, current(table), { k: 'raise', to: 3, c: [0, 0, 3] })
    E.act(table, current(table), { k: 'call' })
    const errors = await openSolo(page, table)
    await untilYouAreAsked(page)
    const label = page.locator(`[data-for="did ${folded}"]`)
    await expect(label).toHaveText('Folded')
    const word = (await label.boundingBox())!
    const card = (await page
      .locator('.thing[data-at="folded"]')
      .first()
      .boundingBox())!
    expect(word.x).toBeGreaterThanOrEqual(card.x - 1)
    expect(word.x).toBeLessThan(card.x + card.width)
    const gap = word.y - card.y - card.height
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThan(card.height / 3)
    await page.screenshot({ path: info.outputPath('folded.png') })
    expect(errors).toEqual([])
  }
)

test(
  'end.hand-is-named: the across rank stands under its cards',
  { tag: LAPTOP },
  async ({ page }, info) => {
    const table = E.newTable()
    for (const [id, name] of PEOPLE) E.sit(table, id, name)
    let seed = 23
    E.deal(table, n => (seed = (seed * 16807) % 2147483647) % n, 0, 'me')
    for (const seat of table.hand!.seats)
      E.pick(table, seat.id, seat.down.slice(0, 2))
    while (!table.hand!.over) {
      if (table.hand!.due) E.nextCard(table)
      else check(table)
    }
    const errors = await openSolo(page, table)
    await untilYouAreAsked(page)
    const label = page.locator('[data-for="hand ~1"]')
    await expect(label).toHaveText('Pair of kings')
    await page.evaluate(() => document.fonts.ready)
    const clipped = await page
      .locator('[data-for^="hand "]')
      .evaluateAll(labels =>
        labels
          .filter(label => label.scrollWidth > label.clientWidth)
          .map(label => label.textContent)
      )
    expect(clipped).toEqual([])
    const word = (await label.boundingBox())!
    const cards = (await things(page)).filter(
      card =>
        (card.at === 'open' || card.at === 'hidden') &&
        card.top < page.viewportSize()!.height / 4
    )
    expect(cards).toHaveLength(7)
    const left = Math.min(...cards.map(card => card.left))
    const right = Math.max(...cards.map(card => card.left + card.width))
    expect(
      Math.abs((left + right) / 2 - page.viewportSize()!.width / 2)
    ).toBeLessThan(1)
    const bottom = Math.max(...cards.map(card => card.top + card.height))
    expect(word.x).toBeGreaterThanOrEqual(left - 1)
    expect(word.x + word.width).toBeLessThanOrEqual(right + 1)
    expect(word.y - bottom).toBeGreaterThanOrEqual(0)
    expect(word.y - bottom).toBeLessThan(cards[0].height / 3)
    await page.screenshot({ path: info.outputPath('across-rank.png') })
    expect(errors).toEqual([])
  }
)

// Use the face of the actual button. The center of the row can be
// right while an unequal pair of outside columns pulls the face left.
for (const [width, height] of [
  [1470, 800],
  [1490, 1040]
]) {
  test(
    `button.centered and place.faces-the-pile before the deal at ${width}×${height}`,
    { tag: LAPTOP },
    async ({ page }) => {
      await page.setViewportSize({ width, height })
      const errors = await openSolo(page)
      const deal = page.locator('.buttons [data-side=middle] button')
      await expect(deal).toBeEnabled()
      const face = (await deal.boundingBox())!
      expect(Math.abs(face.x + face.width / 2 - width / 2)).toBeLessThan(0.5)
      const center = async (who: string) => {
        const box = (await page
          .locator(`[data-for="name ${who}"]`)
          .boundingBox())!
        return box.x + box.width / 2
      }
      expect(Math.abs((await center('~1')) - width / 2)).toBeLessThan(1)
      expect(
        Math.abs((await center('~0')) + (await center('~2')) - width)
      ).toBeLessThan(2)
      // The stock and its count are what we see before there are cards.
      const count = (await page.locator('[data-for="has ~1"]').boundingBox())!
      const across = (await things(page)).filter(
        t => t.at === 'stacks' && t.top < count.y + count.height
      )
      expect(across).toHaveLength(32)
      const left = Math.min(...across.map(t => t.left))
      expect(
        Math.abs((left + count.x + count.width) / 2 - width / 2)
      ).toBeLessThan(3)
      expect(errors).toEqual([])
    }
  )
}

test(
  'table.sideways: your cards and all three betting choices remain in reach after a turn',
  { tag: ['@phone', '@finger'] },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    const choices = page.locator('.buttons button')
    await expect(choices).toHaveCount(3)
    for (const size of [
      { width: 844, height: 390 },
      { width: 568, height: 320 },
      { width: 402, height: 681 }
    ]) {
      await page.setViewportSize(size)
      await expect
        .poll(async () => {
          const buttons = await choices.evaluateAll(nodes =>
            nodes.map(node => node.getBoundingClientRect().toJSON() as DOMRect)
          )
          const cards = (await things(page)).filter(
            t => t.at === 'open' || t.at === 'hidden'
          )
          const floor = Math.max(...cards.map(t => t.top + t.height))
          return (
            buttons.length === 3 &&
            buttons.every(
              b =>
                b.height >= 44 &&
                b.top >= floor &&
                b.bottom <= size.height &&
                b.left >= 0 &&
                b.right <= size.width
            )
          )
        })
        .toBe(true)
    }
    await page.setViewportSize({ width: 844, height: 390 })
    await page.getByRole('button', { name: 'Check' }).tap()
    await expect(page.getByRole('button', { name: 'Check' })).toHaveCount(0)
    expect(errors).toEqual([])
  }
)
