import { expect, type Page } from '@playwright/test'
import { choose } from '../src/bot.ts'
import * as E from '../src/engine.ts'
import { dice } from '../test/app/evening.ts'

/** A real finished hand, including one squared pile of four folded cards. */
export function finishedForReturn(seed: number) {
  const table = E.newTable()
  for (const [id, name] of [
    ['me', '~me'],
    ['~0', '~1'],
    ['~1', '~2'],
    ['~2', '~3']
  ])
    E.sit(table, id, name)
  E.deal(table, dice(seed), 0, 'me')
  E.skip(table, '~0')
  for (const seat of table.hand!.seats)
    if (!seat.folded) E.pick(table, seat.id, choose(seat.down))
  while (!table.hand!.over) {
    if (table.hand!.due) E.nextCard(table)
    else E.act(table, table.hand!.seats[table.hand!.turn].id, { k: 'check' })
  }
  return table
}

// Observe the prompt on the page's own frames. Each remote isVisible()
// poll captures another trace snapshot of the entire moving table.
export async function expectPickTwo(page: Page) {
  await page.waitForFunction(
    () => {
      const label = document.querySelector<HTMLElement>(
        '.me .say b, [data-for="name me"]'
      )
      return (
        label?.innerText.trim() === 'Pick two' &&
        label.getClientRects().length > 0 &&
        getComputedStyle(label).visibility === 'visible'
      )
    },
    undefined,
    { timeout: 5000, polling: 'raf' }
  )
  await expect(page.getByText('Pick two', { exact: true })).toBeVisible()
}
