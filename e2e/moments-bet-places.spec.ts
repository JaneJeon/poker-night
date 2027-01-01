import { expect, test, type BrowserContext } from '@playwright/test'
import { browserMoments, type Moment } from './moments.ts'
import { open } from './table.ts'

test.use({ trace: 'off' })

const moment = (name: string) => browserMoments.find(m => m.name === name)!
const owed = moment('Mom has bet 4')
const paid = moment('Your turn, 4 to call')
const raised = moment('Two have called, Sis hasn’t')
const deal = moment('Choose two to show')
const second = moment('Round 2, your turn, nobody has bet')
const last = moment('The last round, 28 to call')
const moved = { ...owed, view: { ...(owed.view as object), dealer: 'mom' } }

// The nine portrait viewports from the original layout check (issue #6).
const sizes = [
  [440, 728],
  [402, 666],
  [402, 778],
  [375, 553],
  [390, 664],
  [393, 655],
  [430, 739],
  [440, 763],
  [360, 640]
]

async function places(context: BrowserContext, still: Moment, lang: string) {
  const page = await context.newPage()
  try {
    await open(page, still, lang)
    await expect(page.locator('.rival')).toHaveCount(3)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('.pot .heap .stack[data-k="w0"]')).toBeVisible()
    return await page.evaluate(() => {
      const box = (e: Element) => {
        const { x, y, width, height } = e.getBoundingClientRect()
        return { x, y, width, height }
      }
      const rows = [...document.querySelectorAll<HTMLElement>('.rival')].map(
        row => ({
          id: row.dataset.id!,
          deck: !!row.querySelector('.deck'),
          lane: box(row.querySelector('.lane')!),
          stocks: [...row.querySelectorAll('.stock .stack')].map(box),
          bets: [...row.querySelectorAll('.bets .stack')].map(e => ({
            box: box(e),
            outline: !!e.querySelector('.ghost'),
            chips: e.querySelectorAll('g.c').length
          }))
        })
      )
      return {
        rows,
        heap: box(document.querySelector('.pot .heap')!),
        heapChip: box(document.querySelector('.pot .heap .stack[data-k="w0"]')!)
      }
    })
  } finally {
    await page.close()
  }
}

type Box = { x: number; y: number; width: number; height: number }
const samePlace = (actual: Box, expected: Box) => {
  for (const key of ['x', 'y', 'width', 'height'] as const)
    expect(Math.abs(actual[key] - expected[key]), key).toBeLessThanOrEqual(0.5)
}

const tags = (lang: string) => ['@phone', `@${lang}`]

for (const [width, height] of sizes)
  for (const lang of ['en', 'ko'])
    test.describe(`${width}×${height} ${lang}`, { tag: tags(lang) }, () => {
      test.use({ viewport: { width, height }, locale: lang })
      test('bet.one-column, owe.outline-on-bet-spot, stack.keeps-its-spot: fixed places through a hand', async ({
        context
      }) => {
        test.setTimeout(60_000)
        const before = await places(context, deal, lang)
        const owing = await places(context, owed, lang)
        const called = await places(context, paid, lang)
        const more = await places(context, raised, lang)
        const round2 = await places(context, second, lang)
        const round3 = await places(context, last, lang)
        const otherDealer = await places(context, moved, lang)
        const left = owing.rows[0].lane.x
        expect(before.heap.width).toBeGreaterThan(0)
        for (const table of [owing, called, more, round3, otherDealer])
          for (const row of table.rows)
            expect(row.bets.length).toBeGreaterThan(0)
        for (const table of [
          before,
          owing,
          called,
          more,
          round2,
          round3,
          otherDealer
        ]) {
          samePlace(table.heap, before.heap)
          samePlace(table.heapChip, before.heapChip)
          for (const row of table.rows) {
            expect(Math.abs(row.lane.x - left)).toBeLessThanOrEqual(0.5)
            if (row.bets.length)
              expect(Math.abs(row.bets[0].box.x - left)).toBeLessThanOrEqual(
                0.5
              )
          }
        }
        // The four awaited whites become four paid whites at Dad's and Sis's places.
        for (const id of ['dad', 'sis']) {
          const starts = owing.rows.find(row => row.id === id)!.bets
          const ends = called.rows.find(row => row.id === id)!.bets
          expect(starts).toHaveLength(1)
          expect(ends).toHaveLength(1)
          expect(starts[0]).toMatchObject({ outline: true, chips: 0 })
          expect(ends[0]).toMatchObject({ outline: false, chips: 4 })
          samePlace(ends[0].box, starts[0].box)
        }
        // The dealer changes while all holdings remain the same.
        expect(owing.rows.filter(row => row.deck).map(row => row.id)).toEqual([
          'dad'
        ])
        expect(
          otherDealer.rows.filter(row => row.deck).map(row => row.id)
        ).toEqual(['mom'])
        for (const row of owing.rows) {
          const stacks = otherDealer.rows.find(
            other => other.id === row.id
          )!.stocks
          expect(stacks).toHaveLength(row.stocks.length)
          expect(stacks.length).toBeGreaterThan(0)
          stacks.forEach((stack, i) => samePlace(stack, row.stocks[i]))
        }
        // The rise from four to twelve whites empties one of Mom's stacks.
        expect(
          more.rows.find(row => row.id === 'mom')!.stocks.length
        ).toBeLessThan(owing.rows.find(row => row.id === 'mom')!.stocks.length)
      })
    })
