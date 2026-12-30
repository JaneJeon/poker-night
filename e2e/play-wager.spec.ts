import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import {
  check,
  current,
  kept,
  things,
  openSolo,
  untilYouAreAsked,
  worthOf,
  yourTurn
} from './solo.ts'

const EVERYWHERE = ['@phone', '@laptop', '@firefox', '@finger']

/** A covering stack can bet at most 299, while a short stack can call for all 17. */
function unequalStacks(short: boolean, opening: boolean) {
  const table = yourTurn()
  const mixes: E.Chips[] = [
    [8, 16, 21],
    [0, 0, 17],
    [4, 8, 19],
    [4, 8, 19]
  ]
  if (short) [mixes[0], mixes[1]] = [mixes[1], mixes[0]]
  table.players.forEach((player, i) => {
    player.has = mixes[i]
    player.chips = E.worth(player.has)
  })
  if (!opening) {
    check(table)
    E.act(table, current(table), { k: 'raise', to: short ? 28 : 10 })
    while (current(table) !== 'me') E.act(table, current(table), { k: 'call' })
  }
  return table
}

for (const lang of ['en', 'ko']) {
  for (const kind of ['bet', 'raise', 'short call'] as const) {
    test(
      `button.each-is-sayable / allin.chips-on-bet-spot: ${kind} (${lang})`,
      { tag: EVERYWHERE },
      async ({ page }, info) => {
        if (info.project.name === 'finger')
          await page.setViewportSize({ width: 390, height: 844 })
        const short = kind === 'short call'
        const opening = kind === 'bet'
        const table = unequalStacks(short, opening)
        const n = short ? 17 : 299
        const words =
          lang === 'en'
            ? {
                bet: 'Bet 299',
                raise: 'Raise to 299',
                'short call': 'All in 17'
              }
            : {
                bet: '베팅 299',
                raise: '10 받고 289 더',
                'short call': '올인 17'
              }
        const result =
          lang === 'en'
            ? {
                bet: 'Bet 299',
                raise: 'Raised to 299',
                'short call': 'All in 17'
              }
            : { bet: '베팅 299', raise: '레이즈 299', 'short call': '올인 17' }
        await page.addInitScript(
          language => localStorage.setItem('langme', language),
          lang
        )
        const errors = await openSolo(page, table)
        await untilYouAreAsked(page)
        const viewport = page.viewportSize()!
        const own = (await things(page)).filter(
          chip =>
            chip.at === 'stacks' &&
            chip.top >
              viewport.height * (viewport.width < viewport.height ? 0.75 : 0.55)
        )
        expect(worthOf(own)).toBe(short ? 17 : 581)
        const ownIds = new Set(own.map(chip => chip.id))
        const offered = page.locator(
          `.buttons [data-side=${short ? 'middle' : 'right'}] button`
        )
        await expect(offered).toContainText(words[kind])
        expect(
          await offered.evaluate(button => {
            const range = document.createRange()
            range.selectNodeContents(button)
            const text = range.getBoundingClientRect()
            const face = button.getBoundingClientRect()
            return (
              text.left >= face.left &&
              text.right <= face.right &&
              text.top >= face.top &&
              text.bottom <= face.bottom
            )
          })
        ).toBe(true)
        await info.attach('offered action', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
        if (
          kind === 'raise' &&
          ['laptop', 'firefox'].includes(info.project.name)
        )
          await page.keyboard.press('a')
        else await offered.click()
        await page.clock.runFor(400)
        await page.evaluate(() =>
          document.getAnimations().forEach(a => a.finish())
        )
        const after = await kept(page)
        expect(after.players[0].chips).toBe(short ? 0 : 282)
        expect(after.hand!.seats.find(s => s.id === 'me')!.last).toEqual({
          k: short ? 'call' : kind,
          n,
          allin: short
        })
        await expect(
          page.locator('.label').filter({ hasText: result[kind] })
        ).toBeVisible()
        const ownAfter = (await things(page)).filter(chip =>
          ownIds.has(chip.id)
        )
        expect(worthOf(ownAfter.filter(chip => chip.at === 'bet'))).toBe(n)
        expect(worthOf(ownAfter.filter(chip => chip.at === 'stacks'))).toBe(
          short ? 0 : 282
        )
        await info.attach('resulting wager', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
        expect(errors).toEqual([])
      }
    )
  }
}
