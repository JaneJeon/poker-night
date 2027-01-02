import { expect, test } from '@playwright/test'
import { hand } from './hand.ts'
import {
  openSolo,
  kept,
  mine,
  middleOf,
  things,
  untilYouAreAsked,
  worthOf,
  yourTurn,
  type Seen
} from './solo.ts'
import { settle } from './table.ts'

const topOf = (s: Seen) => ({ x: middleOf(s).x, y: s.top + s.height * 0.35 })

test(
  'cloth.from-several-stacks: add from both white stacks, put one back and push the bet in together',
  { tag: ['@phone', '@finger'] },
  async ({ page }, info) => {
    const touch = info.project.name === 'finger'
    const game = yourTurn()
    const errors = await openSolo(page, game)
    await untilYouAreAsked(page)
    const hold = await hand(page, touch)
    const tap = async (s: Seen) => {
      await hold.down(topOf(s))
      await hold.up()
      await settle(page)
    }
    const whites = await mine(page, 'stacks', 'white')
    const red = (await mine(page, 'stacks', 'red'))[0]
    const a = whites[0]
    const b = whites.find(c => Math.abs(c.left - a.left) > a.width / 2)!
    expect(b).toBeDefined()
    await tap(a)
    await tap(b)
    await tap(red)
    expect(worthOf(await mine(page, 'cloth'))).toBe(12)
    expect(await kept(page)).toEqual(game)
    await tap((await mine(page, 'cloth', 'white'))[0])
    const picked = await mine(page, 'cloth')
    expect(worthOf(picked)).toBe(11)
    expect(await kept(page)).toEqual(game)
    const chip = (await mine(page, 'stacks', 'white'))[0]
    await hold.down(topOf(chip))
    const cards = await mine(page, 'open')
    await hold.move(middleOf(cards[0]))
    const mark = page.locator('.chip-outline[data-place="bet:me"]')
    const aside = page.locator('.chip-outline[data-place="cloth"]')
    await expect(mark).toHaveCount(0)
    await expect(aside).toHaveCount(1)
    const pot = (await things(page)).filter(c => c.at === 'heap')
    // Beyond the last chip's rim, on the cloth beside the number.
    const edge = Math.max(...pot.map(c => c.left + c.width))
    const near = { x: edge + chip.width, y: middleOf(pot[0]).y }
    await hold.move(near)
    const paying = page.locator('.buttons[data-paying=true]')
    await expect(paying).toContainText('Bet 12')
    await expect(page.locator('.held-count')).toHaveText('12')
    await expect(page.locator('[data-for="cloth"]')).toHaveCount(0)
    await hold.move(middleOf(cards[0]))
    await expect(page.locator('.held-count')).toHaveText('1')
    await expect(page.locator('[data-for="cloth"]')).toHaveText('11')
    await hold.move(near)
    await expect(paying).toContainText('Bet 12')
    await expect(aside).toHaveCount(0)
    await expect(mark.first()).toBeVisible()
    expect(await kept(page)).toEqual(game)
    // A real handful can pass over the pile. The count must remain legible.
    const center = middleOf(pot[0])
    await hold.move(center)
    await expect(paying).toContainText('Bet 12')
    await settle(page)
    const amount = (await page.locator('[data-for="heap"]').boundingBox())!
    const carried = (await things(page)).filter(c =>
      ['fingers', 'cloth'].includes(c.at)
    )
    expect(carried).toHaveLength(3)
    const gripped = carried.find(c => c.id === chip.id)!
    expect(Math.abs(middleOf(gripped).x - center.x)).toBeLessThan(1)
    for (const c of carried)
      expect(
        c.left >= amount.x + amount.width ||
          c.left + c.width <= amount.x ||
          c.top >= amount.y + amount.height ||
          c.top + c.height <= amount.y
      ).toBe(true)
    await hold.move(near)
    await hold.up()
    await expect
      .poll(
        async () => (await kept(page)).hand!.seats.find(s => s.id === 'me')!.bet
      )
      .toBe(12)
    await settle(page)
    const paid = await mine(page, 'bet')
    expect(paid.map(c => c.id).sort()).toEqual(
      [...picked, chip].map(c => c.id).sort()
    )
    expect(await mine(page, 'cloth')).toHaveLength(0)
    expect(errors).toEqual([])
  }
)

test(
  'chip.top-first: every point on the top face takes just the top chip',
  { tag: '@laptop' },
  async ({ page }) => {
    const errors = await openSolo(page, yourTurn())
    await untilYouAreAsked(page)
    const top = (await mine(page, 'stacks', 'white'))[0]
    const x = middleOf(top).x
    for (const f of [0.2, 0.49, 0.8]) {
      await page.mouse.move(x, top.top + f * top.height)
      await expect(page.locator('.held-count')).toHaveText('1')
    }
    await page.mouse.down()
    await page.mouse.move(x, top.top - 45, { steps: 5 })
    await expect(page.locator('.thing[data-at=fingers]')).toHaveCount(1)
    await page.mouse.up()
    expect(errors).toEqual([])
  }
)

test(
  'drag.is-the-thing: the same chip follows a sweep over the pile and back',
  { tag: ['@phone', '@finger', '@laptop'] },
  async ({ page }, info) => {
    const touch = info.project.name === 'finger'
    const game = yourTurn()
    const errors = await openSolo(page, game)
    await untilYouAreAsked(page)
    const grip = await hand(page, touch)
    const chip = (await mine(page, 'stacks', 'white'))[0]
    const pile = (await things(page)).filter(c => c.at === 'heap')
    const { x, y } = middleOf(pile[0])
    const path = [
      -1.6, -1, -0.6, -0.3, 0, 0.35, 0.7, 1.1, 0.7, 0, -0.4, -1
    ].map(d => x + chip.width * d)
    const observed: number[] = []
    const lifted = page.locator(`.thing[data-id="${chip.id}"]`)
    await grip.down(topOf(chip))
    for (const target of path) {
      await grip.move({ x: target, y })
      const b = (await lifted.boundingBox())!
      observed.push(b.x + b.width / 2)
    }
    await info.attach('Grip and chip centers', {
      body: JSON.stringify({ path, observed }),
      contentType: 'application/json'
    })
    expect(await kept(page)).toEqual(game)
    const drift = Math.max(...path.map((x, i) => Math.abs(observed[i] - x)))
    expect(drift).toBeLessThan(1)
    await grip.move({ x, y })
    await grip.up()
    await settle(page)
    expect((await mine(page, 'bet')).map(c => c.id)).toEqual([chip.id])
    expect(errors).toEqual([])
  }
)
