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
import { slowAward } from './slow-award.ts'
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

const resumeWithMom = (page: Page) =>
  page.getByRole('button', { name: 'Resume Room 엄마', exact: true })
const table = (page: Page) => page.locator('#app')
const mySeat = (page: Page) => page.locator('.me .purse')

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

// Both do whatever there is to do, until it is as it should be.
async function playUntil(pages: Page[], done: () => Promise<boolean>) {
  await expect(async () => {
    for (const page of pages) {
      const fan = page.locator('.choosing .fan [data-do=mark]')
      const chosen = page.locator('.choosing .pub .sel')
      const mayChoose =
        (await fan.count()) && !(await page.locator('.bar.wait').count())
      if (mayChoose && (await chosen.count()) < 2)
        await fan.first().click({ timeout: 1000 })
      const button = page.locator(`${MAIN}:enabled`)
      if (await button.count()) await button.click({ timeout: 1000 })
    }
    expect(await done()).toBe(true)
  }).toPass({ intervals: [100], timeout: 45_000 })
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
  const choosing = laptop.locator('.choosing .fan')
  await playUntil([page], async () => (await choosing.count()) > 0)
  return choosing
}

test.describe('two people', { tag: '@phone' }, () => {
  test('one makes a room and the other comes in through its link', async ({
    page,
    laptop
  }) => {
    const link = await makeRoom(await withoutShare(page))
    await expect(page.locator('.bar button')).toHaveCount(0)
    await page
      .locator('.strip')
      .getByRole('button', { name: '링크 보내기' })
      .click()
    await expect(table(page)).toContainText('링크 복사했어요')
    await laptop.goto(link)
    await expect(table(laptop)).toContainText('엄마')
    await sitDown(laptop, 'Dad')
    await expect(table(page)).toContainText('Dad')
  })

  test('leave.others-see-away: one folds and leaves in the middle of a hand, and comes back', async ({
    page,
    laptop
  }) => {
    await slowAward(page)
    await bothSit(page, laptop)
    await playUntilDadChooses(page, laptop)
    await laptop.getByRole('button', { name: 'Menu' }).click()
    const menu = laptop.getByRole('dialog', { name: 'Menu' })
    await menu.getByRole('button', { name: 'Fold and leave' }).click()
    await expect(resumeWithMom(laptop)).toBeVisible()
    await expect(table(page)).toContainText('자리에 없어요')
    await expect(table(page)).toContainText('땄어요')
    await expect(page.locator('.rival .nm')).toHaveCSS('opacity', '1')
    await expect(page.locator('.rival .own')).toHaveCSS('opacity', '1')
    await expect(page.locator('svg[data-fly]').first()).toBeVisible()

    await laptop.goBack().catch(() => {}) // there may be nothing to go back to
    expect(laptop.url()).not.toContain('/t/')
    await laptop.goto('/')
    await resumeWithMom(laptop).click()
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
    await resumeWithMom(laptop).click()
    await expect(cards).toBeVisible()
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
    await expect(
      page.getByRole('button', { name: '다시 입장', exact: true })
    ).toBeVisible()
    await page.getByRole('button', { name: '다른 방' }).click()
    await page.getByRole('dialog').getByRole('button', { name: /Dad/ }).click()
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

  test('out.lend-by-carrying: the winner picks up winnings, lends one chip and deals again', async ({
    page,
    laptop
  }) => {
    test.setTimeout(90_000)
    await bothSit(page, laptop)
    const people = [page, laptop]
    const heap = (p: Page) => p.locator('.me .won .heap')
    const reset = (p: Page) => button(p, START_OVER)
    const chips = (p: Page, selector: string) =>
      p.locator(selector).evaluateAll(elements => {
        const values: Record<string, number> = { k: 50, r: 10, w: 1 }
        return elements
          .filter(e => !e.closest('.ghost,.soon'))
          .reduce((sum, e) => sum + values[(e as SVGElement).dataset.c!], 0)
      })
    const own = (p: Page) => chips(p, '.me .purse g.c')
    const theirs = (p: Page) => chips(p, '.rival .own .stock g.c')
    const won = (p: Page) => chips(p, '.me .won .heap g.c')

    // Finish the first round normally and go all in when allowed. Stop before
    // either player can reset the room or deal a second hand.
    let winner: Page | undefined
    // A fan card may still be landing when its locator first appears. Retry the actual steps until somebody wins.
    await expect(async () => {
      for (const p of people) {
        if ((await reset(p).isVisible()) && (await won(p)) === 600) {
          // Each screen finishes the award and deck pass on its own clock.
          // Stop playing as soon as either sees the winner. Both screens
          // must finish within this hand's original 60-second budget.
          const other = p === page ? laptop : page
          expect(await reset(other).isVisible()).toBe(true)
          winner = p
          return
        }
      }
      for (const p of people) {
        if (await p.locator('.bar.wait').count()) continue
        const fan = p.locator('.choosing .fan [data-do=mark]')
        if (
          (await fan.count()) &&
          (await p.locator('.choosing .pub .sel').count()) < 2
        )
          await fan.first().click({ timeout: 1000 })
        const push = p.locator(`${ALL_IN}:enabled`)
        const next = p
          .locator(`${MAIN}:enabled`)
          .filter({ hasNotText: START_OVER })
        if (await push.isVisible()) await push.click({ timeout: 1000 })
        else if (await next.isVisible()) await next.click({ timeout: 1000 })
      }
      expect(winner).toBeDefined()
    }).toPass({ timeout: 60_000, intervals: [100] })
    const holder = winner!
    const loser = people.find(p => p !== holder)!
    await expect(reset(loser)).toBeVisible()
    expect(await own(loser)).toBe(0)
    expect(await own(holder)).toBe(0)
    await expect(button(holder, NEXT_HAND)).toHaveCount(0)
    await expect(holder.locator('.rival .own .ghost')).toHaveCount(0)
    await expect(holder.locator('.rival .own .n')).toHaveText('0')
    await expect(loser.locator('.purse .n')).toHaveText('0')

    // Lift a real chip off the won heap. It must be in the hand and the rest
    // must be in the winner's stacks before the loan is said.
    const from = await middle(heap(holder))
    const to = await middle(holder.locator('.rival .own'))
    await holder.mouse.move(from.x, from.y)
    await holder.mouse.down()
    // Show the loan as soon as a chip is carried, before aiming at the empty place.
    await holder.mouse.move(from.x, from.y + 35, { steps: 5 })
    const outline = holder.locator('.rival .stock [data-aim]')
    await expect(outline.first()).toBeVisible()
    await holder.mouse.move(to.x, to.y, { steps: 12 })
    await expect(holder.locator('.hold g.c')).toHaveCount(1)
    const loan = await chips(holder, '.hold g.c')
    expect([1, 10, 50]).toContain(loan)
    expect(await won(holder)).toBe(0)
    expect(await own(holder)).toBe(600 - loan)
    await expect(outline.first()).toBeVisible()
    // Keep the hand still while the other browser receives the stack action and its chips land.
    await expect(loser.locator('.rival .won')).toHaveCount(0)
    await expect.poll(() => theirs(loser)).toBe(600)
    await expect(loser.locator('.rival .own .n')).toHaveText('600')
    await expect(outline.first()).toBeVisible()
    await expect(holder.locator('.hold g.c')).toHaveCount(1)
    expect(await chips(holder, '.hold g.c')).toBe(loan)
    await holder.mouse.up()
    await expect.poll(() => own(loser)).toBe(loan)
    await expect.poll(() => own(holder)).toBe(600 - loan)
    await expect(holder.locator('.hold,[data-fly]')).toHaveCount(0)
    await expect(loser.locator('[data-fly]')).toHaveCount(0)
    await expect.poll(() => theirs(loser)).toBe(600 - loan)
    await expect.poll(() => theirs(holder)).toBe(loan)
    await expect(loser.locator('.purse .n')).toHaveText(String(loan))
    await expect(loser.locator('.rival .own .n')).toHaveText(String(600 - loan))
    await expect(loser.locator('.rival .won')).toHaveCount(0)
    await holder.reload()
    await expect(mySeat(holder)).toBeVisible()
    await expect.poll(() => own(holder)).toBe(600 - loan)
    await expect(holder.locator('.purse .n')).toHaveText(String(600 - loan))
    await expect.poll(() => theirs(holder)).toBe(loan)
    await expect(holder.locator('.me .won')).toHaveCount(0)
    await expect(holder.locator('.me .word.result')).toHaveText(/600/)
    await expect(button(holder, START_OVER)).toHaveCount(0)
    const nextHand = button(holder, NEXT_HAND)
    await expect(nextHand).toBeVisible()
    await nextHand.click()
    for (const p of people)
      await expect(p.locator('.choosing .fan [data-do=mark]')).toHaveCount(4)
    await expect.poll(() => own(holder)).toBe(599 - loan)
    await expect.poll(() => own(loser)).toBe(loan - 1)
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
