// Two people in two browsers: a room, its link, a hand while the server is replaced, leaving and coming back. The one test that needs
// Redis uses TEST_REDIS_URL, or starts a redis-server.
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import {
  expect,
  firefox,
  type Browser,
  type BrowserContextOptions,
  type Page
} from '@playwright/test'
import { middle } from './hand.ts'
import { replacementPort, replacementRedisPort } from '../test/ports.ts'
import {
  watchReplacement,
  beginReplacement,
  replaced,
  replacementState,
  replacementTiming,
  checkReplacements
} from './replacement.ts'
import { pressNewRoom, test as base, withoutShare } from './room-creation.ts'
import { ALL_IN, button, MAIN, NEXT_HAND, START_OVER } from './buttons.ts'

const PHONE: BrowserContextOptions = {
  viewport: { width: 402, height: 681 },
  hasTouch: true,
  isMobile: true,
  locale: 'ko-KR'
}
const CHAT_APP =
  'Mozilla/5.0 (Linux; Android 15; SM-S928N) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36;KAKAOTALK 2611210'

// Somebody else, in a browser of another kind.
const test = base.extend<{ laptop: Page }, { otherBrowser: Browser }>({
  otherBrowser: [
    async ({}, use) => {
      const browser = await firefox.launch()
      await use(browser)
      await browser.close()
    },
    { scope: 'worker' }
  ],
  laptop: async ({ otherBrowser, baseURL }, use) => {
    // What isn't said here it would take over from the phone.
    const context = await otherBrowser.newContext({
      baseURL,
      viewport: { width: 1470, height: 800 },
      hasTouch: false,
      isMobile: false,
      locale: 'en-US'
    })
    await use(await context.newPage())
    await context.close()
  }
})
test.use(PHONE)
test.describe.configure({ timeout: 60_000 })

const table = (page: Page) => page.locator('#app')
/** Your edge of the table, which is only there once you sit at it. */
const mySeat = (page: Page) => page.locator('.cloth .buttons').first()
/** The four you choose from. The others' have only backs. */
const myFour = (page: Page) =>
  page.locator('.thing[data-at=hand]:has(.card[data-side=face])')

async function sitDown(page: Page, name: string) {
  await page.getByRole('textbox').fill(name)
  await page.getByRole('button', { name: /^(Sit down|들어가기)$/ }).click()
  await expect(mySeat(page)).toBeVisible()
}

async function makeRoom(page: Page, home = '/') {
  await page.goto(home)
  await expect(page.locator('.ways button')).toHaveCount(2) // it knows no room yet
  await pressNewRoom(page)
  await sitDown(page, '엄마')
  expect(page.url()).toMatch(/\/t\/[\w-]{22}$/)
  return page.url()
}

/** One more of the four, if two aren't chosen yet. Each lies over the right part of the one before it. */
async function chooseOne(page: Page) {
  const four = myFour(page)
  if ((await four.count()) < 3) return
  const { x, y } = (await four.first().boundingBox())!
  await page.mouse.click(x + 8, y + 24)
}

// Both do whatever there is to do, until it is as it should be.
async function playUntil(pages: Page[], done: () => Promise<boolean>) {
  await expect(async () => {
    for (const page of pages) {
      await chooseOne(page)
      const button = page.locator(`${MAIN}:enabled`).first()
      if (await button.count()) await button.click({ timeout: 1000 })
    }
    expect(await done()).toBe(true)
  }).toPass({ intervals: [100], timeout: 45_000 })
}

const WORTH = { black: 50, red: 10, white: 1 }
/** What the chips in places of this kind are worth together, whoever they belong to. */
const chips = (page: Page, at: string) =>
  page.locator(`.thing[data-at=${at}]`).evaluateAll(
    (all, worth) =>
      all.reduce((sum, e) => {
        const kind = (e as HTMLElement).dataset.id!.replace(/\d+$/, '')
        return sum + worth[kind as keyof typeof worth]
      }, 0),
    WORTH
  )
/** The numbers by everybody's stacks, the smallest first. */
const counts = async (page: Page) => {
  const all = await page.locator('[data-of^="has "]').allInnerTexts()
  return all.map(Number).sort((a, b) => a - b)
}

/** Your own name isn't on your screen, so what was won beside no name is yours. */
async function hasWon(page: Page) {
  const won = page.locator('[data-of^="won "]')
  if (!(await won.count())) return false
  const [, who] = (await won.getAttribute('data-of'))!.split(' ')
  return !(await page.locator(`[data-of="name ${who}"]`).count())
}

/** Everybody goes all in as soon as that can be said. */
async function playUntilOneHasAll(people: Page[]) {
  let winner: Page | undefined
  await expect(async () => {
    for (const page of people) {
      if ((await button(page, START_OVER).count()) && (await hasWon(page)))
        winner = page
    }
    if (winner) return
    for (const page of people) {
      await chooseOne(page)
      const push = page.locator(`${ALL_IN}:enabled`)
      const next = page
        .locator(`${MAIN}:enabled`)
        .filter({ hasNotText: START_OVER })
      if (await push.count()) await push.click({ timeout: 1000 })
      else if (await next.count()) await next.first().click({ timeout: 1000 })
    }
    expect(winner).toBeDefined()
  }).toPass({ timeout: 60_000, intervals: [100] })
  return { winner: winner!, loser: people.find(p => p !== winner)! }
}

// A room with two people in it.
async function bothSit(page: Page, laptop: Page, home?: string) {
  const link = await makeRoom(page, home)
  await laptop.goto(link)
  await sitDown(laptop, 'Dad')
  await expect(table(page)).toContainText('Dad')
  return link
}

async function playUntilDadChooses(page: Page, laptop: Page) {
  const four = myFour(laptop)
  await playUntil([page], async () => (await four.count()) === 4)
  return four
}

test.describe('two people', { tag: '@phone' }, () => {
  test('one makes a room and the other comes in through its link', async ({
    page,
    laptop
  }) => {
    const link = await makeRoom(await withoutShare(page))
    // Alone there's one thing to do.
    await expect(page.locator('.buttons button')).toHaveCount(1)
    await button(page, '초대 링크 보내기').click()
    await expect(table(page)).toContainText('링크 복사했어요')
    await laptop.goto(link)
    await expect(table(laptop)).toContainText('엄마')
    await sitDown(laptop, 'Dad')
    await expect(table(page)).toContainText('Dad')
  })

  test('one folds and leaves in the middle of a hand, and comes back', async ({
    page,
    laptop
  }) => {
    await bothSit(page, laptop)
    await playUntilDadChooses(page, laptop)
    await laptop.getByRole('button', { name: 'Menu' }).click()
    const menu = laptop.getByRole('dialog', { name: 'Menu' })
    await menu.getByRole('button', { name: 'Fold and leave' }).click()
    await expect(table(laptop)).toContainText('Back to the room with 엄마')
    await expect(table(page)).toContainText('자리에 없어요')
    await expect(table(page)).toContainText('땄어요')

    await laptop.goBack().catch(() => {}) // there may be nothing to go back to
    expect(laptop.url()).not.toContain('/t/')
    await laptop.goto('/')
    await laptop.getByRole('button', { name: 'Back to' }).click()
    await expect(mySeat(laptop)).toBeVisible()
    await expect(table(page)).not.toContainText('자리에 없어요')
  })

  test('the browser’s own way back neither asks nor folds', async ({
    page,
    laptop
  }) => {
    await laptop.goto('/')
    await bothSit(page, laptop)
    const cards = await playUntilDadChooses(page, laptop)
    await laptop.goBack()
    await expect(table(page)).toContainText('자리에 없어요')
    await laptop.getByRole('button', { name: 'Back to' }).click()
    await expect(cards).toHaveCount(4)
  })

  test('somebody comes back on the same phone, and then from another browser', async ({
    page,
    laptop,
    browser
  }) => {
    const link = await bothSit(page, laptop)
    await page.goto('about:blank')
    await page.goto(link)
    await expect(mySeat(page)).toBeVisible()
    await page.close()
    await expect(table(laptop)).toContainText('Away')

    const context = await browser.newContext(PHONE)
    const other = await context.newPage()
    await other.goto(link)
    await expect(table(other)).toContainText('엄마 맞으세요?')
    await other.getByRole('button', { name: '다른 이름으로 들어가기' }).click()
    await other.getByRole('textbox', { name: '이름' }).fill('엄마')
    await other.getByRole('button', { name: '들어가기', exact: true }).click()
    await expect(table(other)).toContainText('엄마 맞으세요?')
    await other.getByRole('button', { name: '네, 맞아요' }).click()
    await expect(mySeat(other)).toBeVisible()
    await context.close()
  })

  test('back.private-cards: a newly claimed browser cannot choose unseen cards', async ({
    page,
    laptop,
    browser
  }) => {
    const link = await bothSit(page, laptop)
    await playUntilDadChooses(page, laptop)
    await laptop.close()
    await expect(table(page)).toContainText('자리에 없어요')
    const context = await browser.newContext({
      locale: 'en-US',
      viewport: { width: 1470, height: 800 }
    })
    try {
      const fresh = await context.newPage()
      await fresh.goto(link)
      await fresh.getByRole('button', { name: /that’s me|that's me/i }).click()
      const backs = fresh.locator(
        '.thing[data-at=hand]:has(.card[data-side=back])'
      )
      await expect(backs).toHaveCount(8)
      await expect(fresh.locator('.thing[data-at=hand] .face')).toHaveCount(0)
      const own = backs.filter({ has: fresh.locator('.back') })
      const positions = await own.evaluateAll(cards =>
        cards
          .map(card => card.getBoundingClientRect().toJSON())
          .sort((a, b) => b.y - a.y)
      )
      for (const card of positions.slice(0, 2))
        await fresh.mouse.click(card.x + 8, card.y + 24)
      await expect(fresh.locator('.thing[data-at=spots]')).toHaveCount(0)
      await expect(
        fresh.getByRole('button', { name: 'Show these two' })
      ).toHaveCount(0)
    } finally {
      await context.close()
    }
  })

  test('one makes a second room and goes back to the first', async ({
    page,
    laptop
  }) => {
    await bothSit(page, laptop)
    await page.goBack()
    await expect(table(laptop)).toContainText('Away')
    await pressNewRoom(page)
    await expect(mySeat(page)).toBeVisible() // the name is known by now
    await page.goBack()
    await expect(table(page)).toContainText('만들어 둔 방')
    await page.getByRole('button', { name: 'Dad' }).click()
    await expect(mySeat(page)).toBeVisible()
    await expect(table(page)).toContainText('Dad')
  })

  test('a chat app’s browser, which keeps only cookies, still knows who you are', async ({
    page,
    browser
  }) => {
    const link = await makeRoom(page)
    const context = await browser.newContext({ ...PHONE, userAgent: CHAT_APP })
    await context.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('no')
        }
      })
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
      Object.defineProperty(navigator, 'share', { value: undefined })
    })
    const first = await context.newPage()
    await first.goto(link)
    await sitDown(first, '할머니')
    await first.getByRole('button', { name: '메뉴' }).click()
    const menu = first.getByRole('dialog', { name: '메뉴' })
    await menu.getByRole('button', { name: '링크 보내기' }).click()
    await expect(menu).toContainText('링크 복사했어요')
    await first.close()
    const again = await context.newPage()
    await again.goto(link)
    await expect(mySeat(again)).toBeVisible()
    await context.close()
  })

  test('a link to a room that isn’t there leads to the title screen', async ({
    page
  }) => {
    await page.goto('/t/nothing-of-the-kind')
    await expect(table(page)).toContainText('없어진 방이에요')
    expect(new URL(page.url()).pathname).toBe('/')
  })

  test('out.lend-by-carrying: the winner carries a chip off the winnings onto the outline of the other', async ({
    page,
    laptop
  }) => {
    test.setTimeout(90_000)
    await bothSit(page, laptop)
    const { winner, loser } = await playUntilOneHasAll([page, laptop])
    expect(await chips(winner, 'won')).toBe(600)
    expect(await chips(winner, 'stacks')).toBe(0)
    await expect(button(loser, START_OVER)).toBeVisible()
    await expect(button(winner, NEXT_HAND)).toHaveCount(0)

    const top = await winner.locator('.thing[data-at=won]').evaluateAll(all => {
      const z = (e: Element) => Number(getComputedStyle(e).zIndex)
      const e = all.sort((a, b) => z(b) - z(a))[0]
      const { x, y, width, height } = e.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 3 }
    })
    const outline = await middle(winner.locator('.chip-outline').first())
    await winner.mouse.move(top.x, top.y)
    await winner.mouse.down()
    await winner.mouse.move(outline.x, outline.y, { steps: 12 })
    // The rest is on the winner's stacks before the loan is said, for everybody to see.
    await expect.poll(() => chips(winner, 'fingers')).toBeGreaterThan(0)
    const loan = await chips(winner, 'fingers')
    expect([1, 10, 50]).toContain(loan)
    await expect.poll(() => chips(winner, 'won')).toBe(0)
    expect(await chips(winner, 'stacks')).toBe(600 - loan)
    await expect.poll(() => chips(loser, 'won')).toBe(0)
    await winner.mouse.up()
    for (const p of [winner, loser]) {
      await expect.poll(() => counts(p)).toEqual([loan, 600 - loan])
      expect(await chips(p, 'stacks')).toBe(600)
    }
    await winner.reload()
    await expect.poll(() => counts(winner)).toEqual([loan, 600 - loan])
    await expect(button(winner, START_OVER)).toHaveCount(0)
    await button(winner, NEXT_HAND).click()
    for (const p of [winner, loser]) {
      await expect(myFour(p)).toHaveCount(4)
      await expect
        .poll(() => counts(p))
        .toEqual([loan - 1, 599 - loan].filter(Boolean))
    }
  })

  test('room.sealed-leads-to-one-next-room: both see how it ended and go on to the same room', async ({
    page,
    laptop
  }) => {
    test.setTimeout(90_000)
    const link = await bothSit(page, laptop)
    const { winner, loser } = await playUntilOneHasAll([page, laptop])
    await button(winner, START_OVER).click()
    for (const p of [winner, loser]) {
      await expect(table(p)).toContainText('+300')
      await expect(table(p)).toContainText('−300')
    }
    const again = /^(Play again|한 판 더|다시 하기)/
    for (const p of [winner, loser]) {
      await p.getByRole('button', { name: again }).click()
      await expect(mySeat(p)).toBeVisible()
    }
    expect(winner.url()).not.toBe(link)
    expect(new URL(loser.url()).pathname).toBe(new URL(winner.url()).pathname)
    await expect(table(page)).toContainText('Dad')
    await expect(table(laptop)).toContainText('엄마')
  })

  test('the hand survives a server replacement and a short outage goes unnoticed', async ({
    page,
    laptop
  }) => {
    const worker = test.info().parallelIndex
    const port = replacementPort(worker)
    const redisPort = replacementRedisPort(worker)
    const home = `http://localhost:${port}`
    const redis = process.env.TEST_REDIS_URL
      ? null
      : spawn('redis-server', ['--port', String(redisPort), '--save', ''])
    const env = {
      ...process.env,
      TABLE_KEY: 'dev',
      PORT: String(port),
      REDIS_URL: process.env.TEST_REDIS_URL ?? `redis://localhost:${redisPort}`
    }
    const serve = async () => {
      const server = spawn('node', ['src/server.ts'], {
        env,
        stdio: ['ignore', 'ignore', 'inherit']
      })
      const ready = async () => (await fetch(home + '/health')).ok
      await expect.poll(() => ready().catch(() => false)).toBe(true)
      return server
    }
    let server: ChildProcess | undefined
    try {
      server = await serve()
      const people = [page, laptop]
      await Promise.all(people.map(watchReplacement))
      await bothSit(page, laptop, home)
      const inRound1 = async () =>
        /Round 1/.test(await table(laptop).innerText())
      await playUntil([page, laptop], inRound1)

      await Promise.all(people.map(beginReplacement))
      const started = Date.now()
      const attempts: Record<string, number[]> = { phone: [], laptop: [] }
      page.on('websocket', () => attempts.phone.push(Date.now() - started))
      laptop.on('websocket', () => attempts.laptop.push(Date.now() - started))
      server.kill('SIGTERM')
      await once(server, 'exit')
      const stopped = Date.now() - started
      server = await serve()
      const ready = Date.now() - started
      let states: Awaited<ReturnType<typeof replacementState>>[] = []
      try {
        await Promise.all(people.map(replaced))
        for (const p of people)
          await expect(table(p)).not.toContainText(
            /연결이 끊겼어요|자리에 없어요|Connection lost|Away/
          )
        const over = async () => /Won/.test(await table(laptop).innerText())
        await playUntil(people, over)
      } finally {
        states = await Promise.all(people.map(replacementState))
        const timing = states.map(replacementTiming)
        const body = JSON.stringify({ stopped, ready, attempts, timing })
        console.log('Replacement: ' + body)
        await test.info().attach('replacement timing', {
          body,
          contentType: 'application/json'
        })
      }
      checkReplacements(states)
    } finally {
      server?.kill('SIGKILL')
      redis?.kill()
    }
  })
})
