import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { button } from './buttons.ts'

const rival = (page: Page, name: string) =>
  page.locator('.rival').filter({ hasText: name })
const lifted = (page: Page, name: string) =>
  rival(page, name).locator('.stock g.c.up1')
const peeking = (page: Page, name: string) =>
  rival(page, name).locator('.cards li.b.held')

async function sit(page: Page, link: string, name: string) {
  await page.goto(link)
  await page.getByRole('textbox').fill(name)
  await page.getByRole('button', { name: 'Sit down', exact: true }).click()
  await expect(page.locator('.purse .n')).toHaveText('300')
}

async function choose(page: Page) {
  const cards = page.locator('.choosing .fan [data-do=mark]')
  await expect(cards).toHaveCount(4)
  await expect
    .poll(() =>
      cards.evaluateAll(all =>
        all.every(c => Number(getComputedStyle(c).opacity) === 1)
      )
    )
    .toBe(true)
  await page.locator('.bar:not(.wait)').waitFor({ state: 'attached' })
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await expect(page.locator('.me .pub .sel')).toHaveCount(2)
  await button(page, 'Show these two').click()
  await expect(page.locator('.me .touch')).toBeVisible()
}

async function liftWhite(page: Page) {
  await page.locator('.bar:not(.wait)').waitFor({ state: 'attached' })
  const slot = page.locator('.slot[data-col=w0]')
  await slot.evaluate(async e => {
    await Promise.all(
      e.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {}))
    )
  })
  const start = await slot.evaluate(e => {
    const chip = e.querySelectorAll('g.c')
    const box = chip[chip.length - 1].getBoundingClientRect()
    const x = box.x + box.width / 2
    for (let y = box.top + 1; y < box.bottom; y++) {
      if (document.elementFromPoint(x, y)?.closest('.slot') === e)
        return { x, y }
    }
    throw new Error('Top white chip is outside its stack hit area')
  })
  await page.mouse.move(start.x, start.y)
  await expect(slot.locator('.tag')).toHaveText('1')
  await page.mouse.down()
  await page.mouse.move(start.x, start.y - 65, { steps: 8 })
  await expect(page.locator('.hold')).toHaveAttribute('data-c', '0,0,1')
  return async () => {
    await page.mouse.move(start.x, start.y, { steps: 8 })
    await page.mouse.up()
    await expect(page.locator('.hold')).toHaveCount(0)
  }
}

interface RoomView {
  me?: string
  players?: { id: string; name: string }[]
  hand?: { seats: { id: string; hidden?: number; down?: number[] | null }[] }
  look?: { id: string; i: number[] }
}

test(
  'unsaid.others-see-lifted and peek.others-see-looking: each rival can lift and put down independently',
  { tag: ['@laptop', '@firefox'] },
  async ({ page, browser, viewport, launchOptions }) => {
    test.setTimeout(75_000)
    const server = spawn(process.execPath, ['src/server.ts'], {
      env: { ...process.env, PORT: '0', TABLE_KEY: 'dev', REDIS_URL: '' },
      stdio: ['ignore', 'pipe', 'inherit']
    })
    let output = ''
    server.stdout.on('data', (chunk: Buffer) => {
      output += chunk.toString()
    })
    // Keep each mouse and page visible while another person uses theirs.
    const browsers: Browser[] = []
    try {
      for (let index = 0; index < 2; index++)
        browsers.push(await browser.browserType().launch(launchOptions))
      const people = await Promise.all(
        browsers.map(async (peer, i) => {
          const context = await peer.newContext({
            viewport: viewport!,
            locale: 'en-US',
            reducedMotion: 'reduce'
          })
          return { name: ['Ann', 'Ben'][i], page: await context.newPage() }
        })
      )
      let view: RoomView = {}
      const looks: NonNullable<RoomView['look']>[] = []
      page.on('websocket', ws =>
        ws.on('framereceived', ({ payload }) => {
          const message = JSON.parse(String(payload)) as RoomView
          if (message.players) view = message
          if (message.look) looks.push(message.look)
        })
      )
      await expect.poll(() => output).toMatch(/open on port \d+/)
      const link = `http://localhost:${/open on port (\d+)/.exec(output)![1]}/t/dev?lang=en`
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await sit(page, link, 'Observer')
      for (const person of people) {
        await sit(person.page, link, person.name)
        await expect(rival(page, person.name)).toBeVisible()
      }
      await button(page, 'Deal').click()
      await Promise.all([choose(page), ...people.map(p => choose(p.page))])
      await button(page, 'Deal').click()
      const all = [page, ...people.map(p => p.page)]
      await expect
        .poll(async () => {
          const checks = await Promise.all(
            all.map(p => button(p, 'Check').isVisible())
          )
          return checks.filter(Boolean).length
        })
        .toBe(1)
      const actor = (
        await Promise.all(
          all.map(async p =>
            (await button(p, 'Check').isVisible()) ? p : null
          )
        )
      ).find(p => p !== null)!
      // One of the two rivals is always off turn. Keep that one holding through the check.
      const off = people.find(p => p.page !== actor)!
      const other = people.find(p => p !== off)!
      const putOtherDown = await liftWhite(other.page)
      await expect(lifted(page, other.name)).toHaveCount(1)
      const putOffDown = await liftWhite(off.page)
      await expect(lifted(page, off.name)).toHaveCount(1)
      await expect(lifted(page, other.name)).toHaveCount(1)
      await putOtherDown()
      await expect(lifted(page, other.name)).toHaveCount(0)
      await expect(lifted(page, off.name)).toHaveCount(1)
      await button(actor, 'Check').click()
      await expect(button(actor, 'Check')).toHaveCount(0)
      await expect(lifted(page, off.name)).toHaveCount(1)
      await putOffDown()
      await expect(lifted(page, off.name)).toHaveCount(0)

      for (const person of people) {
        await person.page.locator('.me .touch').click()
        await expect(peeking(page, person.name)).toHaveCount(2)
      }
      for (const person of people) {
        await expect(peeking(page, person.name)).toHaveCount(2)
        const id = view.players!.find(p => p.name === person.name)!.id
        expect(view.hand!.seats.find(s => s.id === id)).toMatchObject({
          hidden: 2
        })
        expect(view.hand!.seats.find(s => s.id === id)?.down).toBeNull()
        expect(looks.filter(l => l.id === id && l.i.length > 0).at(-1)).toEqual(
          expect.objectContaining({ id, i: [0, 1] })
        )
        await expect(
          peeking(page, person.name).locator('.card.back')
        ).toHaveCount(2)
        await expect(
          peeking(page, person.name).locator('.card:not(.back)')
        ).toHaveCount(0)
      }
      await other.page.locator('.me .touch').click()
      await expect(peeking(page, other.name)).toHaveCount(0)
      await expect(peeking(page, off.name)).toHaveCount(2)

      // A replacement page does not inherit a glimpse of a gesture nobody is making now.
      await off.page.reload()
      await expect(off.page.locator('.me .touch')).toBeVisible()
      await expect(peeking(page, off.name)).toHaveCount(0, { timeout: 15_000 })
      await expect(peeking(page, other.name)).toHaveCount(0)
    } finally {
      await Promise.all(browsers.map(peer => peer.close()))
      if (server.exitCode === null) {
        server.kill()
        await once(server, 'exit')
      }
    }
  }
)
