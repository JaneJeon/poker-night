import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { moments } from './moments.ts'
import { kept, openSolo } from './solo.ts'
import { open, settle } from './table.ts'

const PEOPLE = [
  ['me', '~me'],
  ['~0', '~1'],
  ['~1', '~2'],
  ['~2', '~3']
]

/** The badge must have room of its own on the face, including when the words wrap. */
async function shortcutFaults(page: Page, selector: string) {
  return page.locator(selector).evaluateAll(buttons =>
    buttons.flatMap(button => {
      const label = button.querySelector('.button-label')!
      const shortcut = button.querySelector('.button-shortcut')!
      const face = button.getBoundingClientRect()
      const key = shortcut.getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(label)
      const words = range.getBoundingClientRect()
      const overlaps =
        words.right > key.left &&
        words.left < key.right &&
        words.bottom > key.top &&
        words.top < key.bottom
      const outside = [words, key].some(
        box =>
          box.left < face.left ||
          box.right > face.right ||
          box.top < face.top ||
          box.bottom > face.bottom
      )
      return overlaps || outside || key.width === 0
        ? [
            {
              label: label.textContent,
              overlaps,
              outside,
              hidden: key.width === 0
            }
          ]
        : []
    })
  )
}

for (const lang of ['en', 'ko']) {
  for (const viewport of [
    { width: 1470, height: 800 },
    { width: 900, height: 560 }
  ]) {
    test(
      `word.never-overlaps: shortcut hints at ${viewport.width}px in ${lang}`,
      { tag: '@laptop' },
      async ({ page }, info) => {
        await page.setViewportSize(viewport)
        await page.addInitScript(
          lang => localStorage.setItem('langme', lang),
          lang
        )
        const table = E.newTable()
        for (const [id, name] of PEOPLE) E.sit(table, id, name)
        E.deal(table, n => n - 1, 0, 'me')
        await openSolo(page, table)
        for (const key of ['1', '2']) {
          await page.keyboard.press(key)
          await settle(page)
        }
        const main = page.locator('.buttons [data-side=middle] button')
        await expect(main).toHaveAccessibleName(
          lang === 'en' ? 'Show these two' : '이 두 장 오픈'
        )
        await expect(main).toBeEnabled()
        await expect(main.locator('kbd')).toHaveText('Space')
        expect(await shortcutFaults(page, '.buttons button')).toEqual([])
        await info.attach('corrected button', {
          body: await main.screenshot(),
          contentType: 'image/png'
        })
        if (lang === 'en')
          await info.attach('corrected table', {
            body: await page.screenshot(),
            contentType: 'image/png'
          })
        if (lang === 'en' && viewport.width === 900) {
          // Restore the old layout: the same badge is taken out of flex layout and laid over the face.
          const old = await page.addStyleTag({
            content: `
            .button-place .button { position: relative; gap: 0; }
            .button-place .button-shortcut { position: absolute; right: 10px; font-size: 14px; padding: 3px 8px; }
          `
          })
          expect(await shortcutFaults(page, '.buttons button')).toContainEqual(
            expect.objectContaining({ label: 'Show these two', overlaps: true })
          )
          await info.attach('old overlapping layout', {
            body: await main.screenshot(),
            contentType: 'image/png'
          })
          await info.attach('old table layout', {
            body: await page.screenshot(),
            contentType: 'image/png'
          })
          await old.evaluate(node => node.parentNode!.removeChild(node))
        }
        await page.keyboard.press('Space')
        await settle(page)
        expect(
          (await kept(page)).hand!.seats.find(seat => seat.id === 'me')!.pick
        ).toEqual(
          table.hand!.seats.find(seat => seat.id === 'me')!.down.slice(0, 2)
        )
        await openRoomButtons(page, lang)
      }
    )
  }
}

async function openRoomButtons(page: Page, lang: string) {
  const turn = moments.find(moment => moment.name === 'Your turn, 4 to call')!
  const allIn = moments.find(
    moment => moment.name === 'Round 2, your turn, nobody has bet'
  )!
  await open(page, allIn, lang)
  await expect(page.locator('.bar button kbd')).toHaveText(['F', 'Space', 'A'])
  expect(await shortcutFaults(page, '.bar button')).toEqual([])
  const view = structuredClone(turn.view) as {
    options: object | null
    skipIn: object
    players: { id: string; name: string }[]
  }
  view.options = null
  view.skipIn = { mom: 0 }
  view.players.find(player => player.id === 'mom')!.name =
    lang === 'en' ? 'AlexandertheGreatest' : '할아버지할머니할아버지할머니'
  await open(page, { ...turn, view }, lang)
  const main = page.locator('.bar button')
  await expect(main).toHaveCount(1)
  await expect(main.locator('kbd')).toHaveText('Space')
  expect(await shortcutFaults(page, '.bar button')).toEqual([])
}

/** A call that requires exchanging a chip for smaller ones. */
function exchangeTable() {
  const table = E.newTable()
  for (const [id, name] of PEOPLE) E.sit(table, id, name)
  E.deal(table, n => n - 1, 0, 'me')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  const current = () => table.hand!.seats[table.hand!.turn].id
  while (!table.hand!.due) E.act(table, current(), { k: 'check' })
  E.nextCard(table)
  const own = E.player(table, 'me')
  const other = E.player(table, '~2')
  const moved: E.Chips = [0, 0, own.has[2] - 3]
  own.has = E.plus(own.has, moved, -1)
  other.has = E.plus(other.has, moved)
  own.chips = E.worth(own.has)
  other.chips = E.worth(other.has)
  if (current() === 'me') E.act(table, current(), { k: 'check' })
  E.act(table, current(), { k: 'raise', to: 6 })
  while (current() !== 'me') E.act(table, current(), { k: 'call' })
  return table
}

for (const lang of ['en', 'ko']) {
  test(
    `word.never-overlaps: the exchange and its chip example fit beside Space in ${lang}`,
    { tag: '@laptop' },
    async ({ page }) => {
      await page.setViewportSize({ width: 900, height: 560 })
      await page.addInitScript(
        lang => localStorage.setItem('langme', lang),
        lang
      )
      await openSolo(page, exchangeTable())
      const exchange = page
        .locator('.buttons button')
        .filter({ has: page.locator('.exchange') })
      await expect(exchange).toHaveCount(1)
      await expect(exchange.locator('kbd')).toHaveText('Space')
      expect(await shortcutFaults(page, '.buttons button')).toEqual([])
      await page.setViewportSize({ width: 1470, height: 800 })
      await settle(page)
      await expect(exchange).toHaveCount(1)
      expect(await shortcutFaults(page, '.buttons button')).toEqual([])
    }
  )
}
