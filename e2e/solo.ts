// The table of single player, read off the page the way somebody would see it.
import { expect, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import type { Point } from './hand.ts'
import { settle } from './table.ts'

const WORTH = { black: 50, red: 10, white: 1 }
export type Kind = keyof typeof WORTH

export interface Seen {
  id: string
  at: string
  left: number
  top: number
  width: number
  height: number
  z: number
}

/** Every chip and card on the screen, with where it lies. */
export const things = (page: Page): Promise<Seen[]> =>
  page.locator('.thing').evaluateAll(all =>
    all.map(e => {
      const { left, top, width, height } = e.getBoundingClientRect()
      const { id, at } = (e as HTMLElement).dataset
      const z = Number(getComputedStyle(e).zIndex)
      return { id: id!, at: at!, left, top, width, height, z }
    })
  )
export const middleOf = (s: Seen): Point => {
  return { x: s.left + s.width / 2, y: s.top + s.height / 2 }
}
/** You sit nearest: on a phone everything from your bet place down is yours, on a laptop what's below the people at the sides. */
const isMine = (page: Page) => {
  const { width, height } = page.viewportSize()!
  const from = height * (width > height ? 0.55 : 0.45)
  return (s: Seen) => s.top > from
}
const kindOf = (s: Seen) => s.id.replace(/\d+$/, '') as Kind | 'card'

/** What lies in one of your places, the top one first. */
export async function mine(page: Page, at: string, kind?: Kind | 'card') {
  const all = await things(page)
  return all
    .filter(s => s.at === at && (!kind || kindOf(s) === kind))
    .filter(isMine(page))
    .sort((a, b) => b.z - a.z)
}
export const worthOf = (chips: Seen[]) =>
  chips.reduce((sum, s) => sum + WORTH[kindOf(s) as Kind], 0)

/** The table as the browser keeps it. */
export const kept = (page: Page) =>
  page.evaluate(() => {
    const text = localStorage.getItem(
      `react-solo${new URLSearchParams(location.search).get('as') ?? ''}`
    )
    return (JSON.parse(text!) as { table: E.Table }).table
  })

/** Opens single player, on a table you prepared or on a new one, and fails on whatever the page complains about. */
export async function openSolo(page: Page, table?: E.Table, search = '') {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  if (table)
    await page.addInitScript(
      text => {
        const key = `react-solo${new URLSearchParams(location.search).get('as') ?? ''}`
        if (!localStorage.getItem(key)) localStorage.setItem(key, text)
      },
      JSON.stringify({ table, wants: null })
    )
  await page.clock.install()
  await page.goto(`/solo${search}`)
  await expect(page.locator('.thing')).toHaveCount(ALL_THINGS)
  await neverRemake(page)
  await settle(page)
  return errors
}
const ALL_THINGS = 40 + 40 + 80 + 52

/** A chip or a card is one element from the first moment to the last, so none ever comes or goes. */
const neverRemake = (page: Page) =>
  page.locator('.things').evaluate(layer => {
    new MutationObserver(changes => {
      const n = changes.flatMap(c => [
        ...c.addedNodes,
        ...c.removedNodes
      ]).length
      console.error(`${n} chips or cards were made anew`)
    }).observe(layer, { childList: true })
  })

/** On a laptop the name of a button ends with the key that does the same. */
export const button = (page: Page, name: string) =>
  page.locator('.buttons').getByRole('button', { name, disabled: false })

/** Lets the others play until you are asked for something. */
export async function untilYouAreAsked(page: Page) {
  const asks = page
    .locator('.buttons button:enabled')
    .or(page.getByText('Pick two', { exact: true }))
  for (let i = 0; i < 80 && !(await asks.count()); i++) await settle(page)
  await expect(asks.first()).toBeVisible()
}

/** Every chip is somewhere: the ones on the screen are the ones the rules know of. */
export async function expectTheRightChips(page: Page) {
  const seen = (await things(page)).filter(
    s => s.at !== 'case' && kindOf(s) !== 'card'
  )
  const count = (kind: Kind) => seen.filter(s => kindOf(s) === kind).length
  expect([count('black'), count('red'), count('white')]).toEqual(
    E.total(await kept(page))
  )
}

export async function pickTwo(page: Page) {
  await expect(page.locator('.card-outline')).toHaveCount(2)
  for (const n of [1, 2]) {
    const [card] = await mine(page, 'hand', 'card')
    await page.mouse.click(card.left + card.width * 0.8, middleOf(card).y)
    await settle(page)
    expect(await mine(page, 'spots')).toHaveLength(n)
    await expect(page.locator('.card-outline')).toHaveCount(2 - n)
  }
  await button(page, 'Show these two').click()
  await settle(page)
}

/** Every outline of chips there is right now. */
export const outlines = (page: Page, place?: string): Promise<Seen[]> =>
  page
    .locator(place ? `.chip-outline[data-place="${place}"]` : '.chip-outline')
    .evaluateAll(all =>
      all.map(e => {
        const { left, top, width, height } = e.getBoundingClientRect()
        return { id: '', at: 'outline', left, top, width, height, z: 0 }
      })
    )

/** The outline on your bet place: what you owe, or where the chips you carry would lie. It stands above your cards or beside them, and
 * your stacks are nearer to you. */
export async function betOutline(page: Page): Promise<Seen> {
  const own = (await outlines(page, 'bet:me')).sort((a, b) => a.top - b.top)
  expect(own.length).toBeGreaterThan(0)
  return own[0]
}

export async function clothOutline(page: Page): Promise<Seen> {
  const own = (await outlines(page, 'cloth')).sort((a, b) => a.top - b.top)
  expect(own.length).toBeGreaterThan(0)
  return own[0]
}

/** Takes the top chip of one of your stacks with the mouse and carries it to where `place` says, once it's in your hand. */
export async function carry(
  page: Page,
  kind: Kind,
  place: () => Promise<Seen>
) {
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
export const dragToCloth = (page: Page, kind: Kind) =>
  carry(page, kind, () => clothOutline(page))

/** Your turn in round 2, and nobody has bet. */
export function yourTurn() {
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
export const PEOPLE = [
  ['me', '~me'],
  ['~0', '~1'],
  ['~1', '~2'],
  ['~2', '~3']
]
export const current = (table: E.Table) =>
  table.hand!.seats[table.hand!.turn].id
export const check = (table: E.Table) =>
  E.act(table, current(table), { k: 'check' })

export const bottomOf = (s: { top: number; height: number }) => s.top + s.height

/** The game's clock advances the act, but the browser's native transitions have their own clock. */
export async function finishPaidChips(page: Page) {
  await page.clock.runFor(400)
  await page.locator('.thing[data-at="bet"]').evaluateAll(chips => {
    for (const chip of chips) {
      // Flush the destination style before finishing the transition to it.
      chip.getBoundingClientRect()
      for (const animation of chip.getAnimations()) animation.finish()
    }
  })
}
