import { expect } from '@playwright/test'
import { ROOMS_PER_HOUR } from '../src/store.ts'
import { hand, middle } from './hand.ts'
import { pressNewRoom, test } from './room-creation.ts'

const tag = ['@laptop', '@finger']

for (const [index, name] of [
  'black chip',
  'blue chip',
  'green chip',
  'red chip',
  'first white chip',
  'second white chip',
  'top card'
].entries())
  test(
    `title.case-can-be-touched: ${name} comes with your hand and goes back`,
    { tag },
    async ({ page, isMobile }) => {
      if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
      await page.goto('/?lang=en')
      const things = page.locator('.case-things [data-item]')
      const thing = things.nth(index)
      const item = index < 6 ? 'chip' : 'card'
      const held = page.locator('.case-hand [data-item]')
      await expect(things).toHaveCount(7)
      const all = await things.count()
      const home = (await thing.boundingBox())!
      const from = await middle(thing)
      const pointer = await hand(page, isMobile)
      const scrolls = () =>
        page.locator('main').evaluate(e => [e.scrollWidth, e.scrollHeight])
      const before = await scrolls()

      await pointer.down(from)
      await expect(held).toHaveCount(1)
      await expect(held).toHaveAttribute('data-item', item)
      await expect(
        page.locator('.case-things [data-open] > .next-face')
      ).toBeVisible()
      const to = await middle(page.getByRole('button', { name: 'New room' }))
      await pointer.move(to)
      await expect(things).toHaveCount(all - 1)
      const above = item === 'chip' ? 54 : 0
      const way = {
        x: to.x - from.x,
        y: to.y - from.y - (isMobile ? above : 0)
      }
      await expect
        .poll(async () => {
          const at = (await held.boundingBox())!
          return Math.hypot(at.x - home.x - way.x, at.y - home.y - way.y)
        })
        .toBeLessThan(1)
      expect(await scrolls()).toEqual(before)

      await pointer.up()
      await expect(held).toHaveCount(0)
      await expect(things).toHaveCount(all)
      expect(await thing.boundingBox()).toEqual(home)
      expect(new URL(page.url()).pathname).toBe('/')
      await expect(page.getByRole('button', { name: 'New room' })).toBeEnabled()
      await expect(
        page.getByRole('button', { name: 'Single player' })
      ).toBeEnabled()
      await expect(page.getByRole('radio', { name: '한국어' })).toBeVisible()
    }
  )

test(
  'title.is-their-case: a button that failed comes up again and the page says why',
  { tag: '@laptop' },
  async ({ page, extraHTTPHeaders }) => {
    for (let i = 0; i < ROOMS_PER_HOUR; i++)
      await page.request.post('/rooms', { headers: extraHTTPHeaders })
    await page.goto('/?lang=en')
    const newRoom = page.getByRole('button', { name: 'New room' })
    await newRoom.click()
    await expect(page.getByRole('alert')).toHaveText(
      'That’s a lot of new rooms. Try again in an hour.'
    )
    await expect(newRoom).not.toHaveAttribute('data-pending')
  }
)

test(
  'language.before-sitting: the language you choose on the title goes with you',
  { tag },
  async ({ page }) => {
    await page.goto('/?lang=en')
    await page.getByRole('radio', { name: '한국어' }).click()
    await expect(page).toHaveTitle('포커 한판')
    await pressNewRoom(page)
    await expect(page.getByLabel('이름')).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: '방 만들기' })).toBeVisible()
    await page.getByRole('button', { name: '혼자 하기' }).click()
    await expect(page).toHaveURL(url => url.pathname === '/solo')
    await expect(
      page.getByRole('button', { name: /카드 돌리기/ })
    ).toBeVisible()
  }
)
