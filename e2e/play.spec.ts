// Plays whole hands of single player with a mouse and the space bar. Fails when the page complains, when a chip comes or goes, or when
// a button says something else than the chips. What was pressed is in the report.
// More hands: HANDS=10 npx playwright test play
import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { settle } from './table.ts'
import { MAIN } from './buttons.ts'

const HANDS = Number(process.env.HANDS ?? 2)
const ME = 'me'

test.use({ viewport: { width: 1520, height: 942 } })

// The table as the page keeps it in the browser.
const table = (page: Page) =>
  page.evaluate(() => {
    const room = JSON.parse(localStorage.getItem('solo')!) as { text: string }
    return (JSON.parse(room.text) as { t: E.Table }).t
  })

const words = async (page: Page, selector: string) => {
  const text = await page.locator(selector).first().innerText()
  return text.replace(/\s+/g, ' ').trim()
}

// Points at the nth chip from the top of a stack, and says how many the stack shows as taken.
async function pointAt(page: Page, kind: string, n: number) {
  const stack = page.locator(`.slot[data-arg=${kind}]`).last()
  const box = (await stack.locator('.stack').boundingBox())!
  const x = box.x + box.width / 2
  const chipFromTop = (n: number) =>
    stack.evaluate((e, n) => {
      const chip = [...e.querySelectorAll('g.c')].at(-n)
      const { top, bottom } = (
        chip ?? e.querySelector('g.c')!
      ).firstElementChild!.getBoundingClientRect()
      return { top, bottom }
    }, n)
  await page.mouse.move(700, 560)
  await page.mouse.move(x, (await chipFromTop(1)).top + 8)
  await settle(page) // the stack opens under the pointer
  await page.mouse.move(x, (await chipFromTop(n)).bottom - 6)
  await settle(page)
  return stack.evaluate(e => (e as HTMLElement).style.getPropertyValue('--u'))
}

async function dragTo(page: Page, selector: string) {
  await page.mouse.down()
  const box = (await page.locator(selector).first().boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 6
  })
  await page.mouse.up()
  await settle(page)
}

test(
  'whole hands against the bots',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }, info) => {
    test.setTimeout(HANDS * 60_000)
    const errors: string[] = []
    const story: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => m.type() === 'error' && errors.push(m.text()))
    const button = page.locator(`${MAIN}:enabled`)

    await page.clock.install()
    await page.goto('/solo')
    await settle(page)
    const chips = E.total(await table(page))
    let hands = 0
    let tried = 0
    for (let i = 0; i < 400 && hands < HANDS; i++) {
      const t = await table(page)
      expect(E.total(t), story.at(-1)).toEqual(chips)
      const waits = !(await button.count())
      const choosing = await page.locator('.choosing .fan').count()
      if (choosing && !(await page.locator('.bar.wait').count())) {
        const cards = page.locator('.fan [data-do=mark]')
        await cards.nth(0).click()
        await settle(page)
        await cards.nth(0).click()
        await settle(page)
      } else if (waits) {
        await settle(page)
        continue
      }
      const options = E.playing(t) ? E.options(t, ME) : null
      if (tried === 0 && options?.check && options.max >= 3) {
        tried = 1
        const shown = await pointAt(page, 'w', 3)
        await page.mouse.down()
        await page.mouse.up()
        await settle(page)
        expect(await words(page, MAIN)).toContain(shown)
        await pointAt(page, 'r', 1)
        await dragTo(page, '.rival')
        continue
      }
      if (tried < 2 && options && !options.check) {
        tried = 2
        await pointAt(page, 'w', Math.min(8, options.call))
        await dragTo(page, '.pot .heap')
        continue
      }
      story.push(await words(page, '.bar'))
      await page.keyboard.press(' ')
      await settle(page)
      if (t.hand?.over) {
        hands++
        story.push(`hand ${hands} is over`)
      }
    }
    await info.attach('what happened', {
      body: story.join('\n'),
      contentType: 'text/plain'
    })
    expect(errors).toEqual([])
    expect(hands).toBe(HANDS)
  }
)
