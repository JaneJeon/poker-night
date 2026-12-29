// Two people in two browsers: a room, its link, a hand while the server is replaced, leaving and coming back. The one test that needs
// Redis uses TEST_REDIS_URL, or starts a redis-server.
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import {
  expect,
  firefox,
  test as base,
  type Browser,
  type BrowserContextOptions,
  type Page
} from '@playwright/test'

const PHONE: BrowserContextOptions = {
  viewport: { width: 440, height: 728 },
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
      viewport: { width: 1040, height: 728 },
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
const mySeat = (page: Page) => page.locator('.me .purse')

async function sitDown(page: Page, name: string) {
  await page.locator('#name').fill(name)
  await page.locator('.seat form button').click()
  await expect(mySeat(page)).toBeVisible()
}

async function makeRoom(page: Page, home = '/') {
  await page.goto(home)
  await page.locator('[data-do=fresh]').click()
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
      const button = page.locator('.bar:not(.wait) .keys .go:enabled')
      if (await button.count()) await button.click({ timeout: 1000 })
    }
    expect(await done()).toBe(true)
  }).toPass({ intervals: [100], timeout: 45_000 })
}

test.describe('two people', { tag: '@phone' }, () => {
  test('one makes a room and the other comes in through its link', async ({
    page,
    laptop
  }) => {
    const link = await makeRoom(page)
    await expect(page.locator('.keys button')).toHaveCount(0)
    await page.locator('.send').click()
    await expect(table(page)).toContainText('링크 복사했어요')
    await laptop.goto(link)
    await expect(table(laptop)).toContainText('엄마')
    await sitDown(laptop, 'Dad')
    await expect(table(page)).toContainText('Dad')
  })

  test('one leaves in the middle of a hand and comes back', async ({
    page,
    laptop
  }) => {
    const link = await makeRoom(page)
    await laptop.goto(link)
    await sitDown(laptop, 'Dad')
    const choosing = laptop.locator('.choosing .fan')
    await playUntil([page], async () => (await choosing.count()) > 0)
    await laptop.locator('[data-do=sheet]').click()
    await laptop.locator('#box [data-do=leave]').click()
    await expect(laptop.locator('#box [data-do=stay]')).toBeVisible()
    await laptop.locator('#box [data-do=leave]').click()
    await expect(table(laptop)).toContainText('Back to the room with 엄마')
    await expect(table(page)).toContainText('나갔어요')
    await expect(table(page)).toContainText('땄어요')
    await laptop.locator('[data-do=room]').click()
    await expect(mySeat(laptop)).toBeVisible()
    await expect(page.locator('.rival .did')).not.toContainText('나갔어요')
  })

  test('somebody comes back on the same phone, and then from another browser', async ({
    page,
    laptop,
    browser
  }) => {
    const link = await makeRoom(page)
    await laptop.goto(link)
    await sitDown(laptop, 'Dad')
    await page.goto('about:blank')
    await page.goto(link)
    await expect(mySeat(page)).toBeVisible()
    await page.close()
    await expect(table(laptop)).toContainText('Offline')

    const context = await browser.newContext(PHONE)
    const other = await context.newPage()
    await other.goto(link)
    await other.locator('#name').fill('엄마')
    await other.locator('.seat form button').click()
    await expect(table(other)).toContainText('엄마 맞으세요?')
    await other.locator('[data-do=claim]').click()
    await expect(mySeat(other)).toBeVisible()
    await context.close()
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
    await first.locator('[data-do=sheet]').click()
    await first.locator('#box [data-do=invite]').click()
    await expect(first.locator('#box')).toContainText('링크 복사했어요')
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

  test('nobody notices that the server is replaced in the middle of a hand', async ({
    page,
    laptop
  }) => {
    const port = 3300 + test.info().parallelIndex
    const redisPort = port + 100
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
      await laptop.goto(await makeRoom(page, home))
      await sitDown(laptop, 'Dad')
      const inRound1 = async () =>
        /Round 1/.test(await table(laptop).innerText())
      await playUntil([page, laptop], inRound1)

      const noticed: string[] = []
      const watch = (page: Page) =>
        page.exposeFunction('noticed', (text: string) => noticed.push(text))
      await Promise.all([watch(page), watch(laptop)])
      for (const p of [page, laptop])
        await p.evaluate(() => {
          const app = document.getElementById('app')!
          const lost = /연결이 끊겼어요|연결 끊김|Connection lost|Offline/
          new MutationObserver(() => {
            const said = lost.exec(app.innerText)
            if (said)
              (window as unknown as { noticed(s: string): void }).noticed(
                said[0]
              )
          }).observe(app, { childList: true, subtree: true })
        })
      server.kill('SIGTERM')
      await once(server, 'exit')
      server = await serve()
      const over = async () => /Won/.test(await table(laptop).innerText())
      await playUntil([page, laptop], over)
      expect(noticed).toEqual([])
    } finally {
      server?.kill('SIGKILL')
      redis?.kill()
    }
  })
})
