import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import {
  roundOne,
  roundTwo,
  owes,
  COVERING,
  ME
} from '../test/wager-fixture.ts'
import {
  openSolo,
  kept,
  untilYouAreAsked,
  mine,
  things,
  worthOf
} from './solo.ts'
import { settle } from './table.ts'

const DESKTOP = ['@laptop', '@firefox']

// The built room client sends its actual messages to the same Room used by the server.
async function openRoom(page: Page, table: E.Table, lang: string) {
  const room = new Room()
  room.t = table
  for (const player of table.players) {
    room.playerOf[player.id] = player.id
    room.heard[`${player.id} socket`] = room.now
  }
  await page.routeWebSocket(/\/ws\//, ws => {
    const view = () => ws.send(JSON.stringify(room.view(ME)))
    ws.onMessage(raw => {
      const message = JSON.parse(String(raw)) as Message
      if (message.t === 'hi') return ws.send('{"hi":1}')
      if (message.t === 'hold' || message.t === 'look') return
      room.take(ME, message)
      view()
    })
    view()
  })
  await page.clock.install()
  await page.goto('/t/dev?lang=' + lang)
  await settle(page)
}

const action = (page: Page, side: 'middle' | 'right') =>
  page.locator(`:is(.buttons,.bar) [data-side=${side}] button`)

async function insideFace(page: Page, side: 'middle' | 'right') {
  const fits = await action(page, side).evaluate(button => {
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
  expect(fits).toBe(true)
}

async function open(
  page: Page,
  client: 'room' | 'solo',
  table: E.Table,
  lang: string
) {
  if (client === 'room') {
    await openRoom(page, table, lang)
    return
  }
  await page.addInitScript(
    language => localStorage.setItem('langme', language),
    lang
  )
  await openSolo(page, table, `?lang=${lang}`)
  await untilYouAreAsked(page)
}

const state = (page: Page, client: 'room' | 'solo', t: E.Table) =>
  client === 'room' ? Promise.resolve(t) : kept(page)

for (const client of ['solo', 'room'] as const) {
  for (const lang of ['en', 'ko']) {
    test(
      `bet.round1-limits: ${client} counts the call in a raise of six (${lang})`,
      { tag: '@phone' },
      async ({ page }) => {
        const t = roundOne(3, '~1')
        E.act(t, '~1', { k: 'raise', to: 3 })
        await open(page, client, t, lang)
        for (let n = 0; n < 7; n++) {
          await page.keyboard.press('ArrowUp')
          await settle(page)
        }
        const reason = page.getByText(
          lang === 'en' ? '6 max, call included' : '콜 포함 최대 6',
          { exact: true }
        )
        await expect(reason).toBeVisible()
        if (client === 'solo') {
          const tag = await page
            .locator('[data-for="tag me first"]')
            .boundingBox()
          expect((await reason.boundingBox())!.x).toBeGreaterThan(
            tag!.x + tag!.width
          )
        }
        await expect(action(page, 'middle')).toContainText(
          lang === 'en' ? 'Raise to 6' : '3 받고 3 더'
        )
        await action(page, 'middle').click()
        await expect
          .poll(
            async () =>
              (await state(page, client, t)).hand!.seats.find(s => s.id === ME)!
                .bet
          )
          .toBe(6)
      }
    )
  }
}

for (const client of ['solo', 'room'] as const) {
  for (const lang of ['en', 'ko']) {
    test(
      `bet.round1-limits: ${client} caps the opening when only three players paid antes (${lang})`,
      { tag: DESKTOP },
      async ({ page }, info) => {
        const t = roundOne(3)
        await open(page, client, t, lang)
        for (let n = 1; n <= 3; n++) {
          await page.keyboard.press('ArrowUp')
          await settle(page)
        }
        const name = lang === 'en' ? 'Bet 3' : '베팅 3'
        await expect(action(page, 'middle')).toContainText(name)
        await page.keyboard.press('ArrowUp')
        await settle(page)
        await expect(action(page, 'middle')).toContainText(name)
        await expect(
          page.getByText(
            lang === 'en'
              ? '3 at most to open round 1'
              : '첫 베팅은 3개까지예요',
            { exact: true }
          )
        ).toBeVisible()
        await expect(action(page, 'right')).toHaveCount(0)
        await info.attach('Opening after choosing a fourth chip', {
          body: await page.screenshot(),
          contentType: 'image/png'
        })
        await action(page, 'middle').click()
        await expect
          .poll(
            async () =>
              (await state(page, client, t)).hand!.seats.find(s => s.id === ME)!
                .paid
          )
          .toBe(4)
      }
    )
  }

  const scenarios = [
    {
      kind: 'bet',
      lang: 'en',
      tags: ['@laptop', '@phone', ...(client === 'solo' ? ['@finger'] : [])]
    },
    { kind: 'raise', lang: 'ko', tags: ['@laptop', '@phone'] },
    { kind: 'raise', lang: 'en', tags: ['@firefox'] },
    { kind: 'short call', lang: 'en', tags: ['@laptop'] },
    { kind: 'short call', lang: 'ko', tags: ['@phone'] }
  ] as const
  for (const { kind, lang, tags } of scenarios) {
    test(
      `button.each-is-sayable: ${client} ${kind} (${lang})`,
      { tag: [...tags] },
      async ({ page }, info) => {
        if (info.project.name === 'finger')
          await page.setViewportSize({ width: 390, height: 844 })
        const short = kind === 'short call'
        const mixes = [...COVERING]
        if (short) [mixes[0], mixes[1]] = [mixes[1], mixes[0]]
        const table = roundTwo(mixes)
        if (kind !== 'bet') owes(table, short ? 28 : 10)
        const side = short ? 'middle' : 'right'
        const offered =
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
            : {
                bet: '베팅 299',
                raise: '레이즈 299',
                'short call': '올인 17'
              }
        await open(page, client, table, lang)
        const press = action(page, side)
        await expect(press).toBeEnabled()
        await expect(press).toContainText(offered[kind])
        await insideFace(page, side)
        const own = client === 'solo' ? await mine(page, 'stacks') : []
        if (
          kind === 'raise' &&
          ['laptop', 'firefox'].includes(info.project.name)
        )
          await page.keyboard.press('a')
        else if (info.project.name === 'finger') await press.tap()
        else await press.click()
        await expect
          .poll(
            async () => E.player(await state(page, client, table), ME).chips
          )
          .toBe(short ? 0 : 282)
        const after = await state(page, client, table)
        expect(after.hand!.did).toMatchObject({
          id: ME,
          k: short ? 'call' : kind,
          n: short ? 17 : 299,
          allin: short
        })
        // Read the actual label in the accepted wager's moment, before the next player acts.
        await page.clock.runFor(350)
        await page.evaluate(() =>
          document.getAnimations().forEach(a => a.finish())
        )
        const word =
          client === 'solo'
            ? page.locator('.label')
            : page.locator('.me .word, .side .word')
        await expect(
          word.filter({ hasText: result[kind] }).first()
        ).toBeVisible()
        if (client === 'solo') {
          const ownIds = new Set(own.map(chip => chip.id))
          const moved = (await things(page)).filter(chip => ownIds.has(chip.id))
          expect(worthOf(moved.filter(chip => chip.at === 'bet'))).toBe(
            short ? 17 : 299
          )
        }
      }
    )
  }

  test(
    `bet.button-uses-the-chosen-chips: ${client} completes a staged call through one exchange`,
    { tag: DESKTOP },
    async ({ page }) => {
      const table = owes(
        roundTwo([
          [7, 7, 1],
          [3, 8, 30],
          [3, 8, 28],
          [3, 9, 17]
        ]),
        10
      )
      await open(page, client, table, 'en')
      await expect(action(page, 'middle')).toContainText('Call 10')
      await page.keyboard.press('ArrowUp')
      await settle(page)
      const staged =
        client === 'solo'
          ? page.locator('.thing[data-at=cloth]')
          : page.locator('.me .slot[data-col=w0] .tag')
      await expect(staged).toHaveCount(1)
      const selectedId =
        client === 'solo'
          ? await staged.getAttribute('data-id')
          : await page
              .locator('.me .slot[data-col=w0] g.c')
              .last()
              .getAttribute('data-id')
      await expect(action(page, 'middle')).toContainText('Exchange')
      await action(page, 'middle').click()
      await settle(page)
      expect(E.player(await state(page, client, table), ME).has).toEqual([
        7, 6, 11
      ])
      await expect(staged).toHaveCount(1)
      await expect(action(page, 'middle')).toContainText('Call 10')
      if (client === 'solo')
        expect(await staged.getAttribute('data-id')).toBe(selectedId)
      else
        expect(
          await page
            .locator('.me .slot[data-col=w0] g.c')
            .last()
            .getAttribute('data-id')
        ).toBe(selectedId)
      await action(page, 'middle').click()
      await page.clock.runFor(300)
      await expect
        .poll(async () => (await state(page, client, table)).hand!.did?.c)
        .toEqual([0, 0, 10])
    }
  )

  test(
    `bet.button-uses-the-chosen-chips: ${client} cannot round the max or replace a staged chip`,
    { tag: DESKTOP },
    async ({ page }) => {
      const table = roundTwo([
        [7, 7, 1],
        [3, 8, 30],
        [3, 8, 28],
        [3, 9, 17]
      ])
      await open(page, client, table, 'en')
      await expect(action(page, 'right')).toContainText('Bet 260')
      await page.keyboard.press('ArrowUp')
      await settle(page)
      await expect(action(page, 'right')).toHaveCount(0)
      await expect(action(page, 'middle')).toContainText('Bet 1')
      await page.keyboard.press('a')
      await settle(page)
      expect(E.player(await state(page, client, table), ME).chips).toBe(421)
      await page.keyboard.press('Space')
      await expect
        .poll(async () => (await state(page, client, table)).hand!.did?.c)
        .toEqual([0, 0, 1])
    }
  )

  test(
    `bet.button-uses-the-chosen-chips: ${client} hides a maximum with missing denominations`,
    { tag: '@laptop' },
    async ({ page }) => {
      const table = roundTwo([
        [6, 10, 0],
        [4, 4, 27],
        [4, 4, 27],
        [2, 14, 22]
      ])
      await open(page, client, table, 'en')
      await expect(action(page, 'middle')).toContainText('Check')
      await expect(action(page, 'right')).toHaveCount(0)
      await page.keyboard.press('a')
      await settle(page)
      expect(E.player(await state(page, client, table), ME).chips).toBe(400)
    }
  )
}

test(
  'bet.button-uses-the-chosen-chips: a room exchange takes the red beneath the lifted one',
  { tag: '@laptop' },
  async ({ page }) => {
    const table = owes(
      roundTwo([
        [7, 7, 1],
        [3, 8, 30],
        [3, 8, 28],
        [3, 9, 17]
      ]),
      15
    )
    await openRoom(page, table, 'en')
    const red = page.locator('.me .slot[data-col=r0]')
    const chip = red.locator('g.c').last()
    const point = await chip.evaluate(e => {
      const box = e.getBoundingClientRect()
      return { x: box.left + box.width / 2, y: box.top + box.height / 3 }
    })
    await page.mouse.click(point.x, point.y)
    await settle(page)
    await expect(red.locator('.tag')).toHaveText('10')
    const lifted = red.locator('g.c.up1')
    const chosen = await lifted.getAttribute('data-id')
    await expect(action(page, 'middle')).toContainText('Exchange')
    await action(page, 'middle').click()
    await settle(page)
    expect(E.player(table, ME).has).toEqual([7, 6, 11])
    await expect(red.locator('.tag')).toHaveText('10')
    expect(await lifted.getAttribute('data-id')).toBe(chosen)
    await expect(action(page, 'middle')).toContainText('Call 15')
    await action(page, 'middle').click()
    await expect.poll(() => table.hand!.did?.c).toEqual([0, 1, 5])
  }
)
