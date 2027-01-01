import { expect, type WebSocketRoute } from '@playwright/test'
import { Room } from '../src/room.ts'
import { ROOMS_PER_HOUR } from '../src/store.ts'
import type { YourRoom } from '../src/app/room/remembered.ts'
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
      // WebKit can deliver integer mouse coordinates even when the middle
      // of the case or a button lies between pixels. Send exact positions.
      const pixel = ({ x, y }: { x: number; y: number }) => ({
        x: Math.round(x),
        y: Math.round(y)
      })
      const from = pixel(await middle(thing))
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
      const to = pixel(
        await middle(page.getByRole('button', { name: 'New Room' }))
      )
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
      await expect(page.getByRole('button', { name: 'New Room' })).toBeEnabled()
      await expect(
        page.getByRole('button', { name: 'Single Player' })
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
    const newRoom = page.getByRole('button', { name: 'New Room' })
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

for (const lang of ['en', 'ko']) {
  test(
    `title.lists-your-rooms: a delayed refresh cannot reopen a sealed paper (${lang})`,
    { tag: ['@phone', '@finger'] },
    async ({ page }) => {
      const url = `/?lang=${lang}`
      const open = page.getByRole('button', {
        name: lang === 'en' ? 'Resume Room One' : '다시 입장 One',
        exact: true
      })
      const expired = page.getByRole('button', {
        name: lang === 'en' ? 'Resume Room Gone' : '다시 입장 Gone',
        exact: true
      })
      const result = page.getByRole('button', {
        name: lang === 'en' ? 'Past Results' : '지난 기록',
        exact: true
      })
      await page.addInitScript(() => {
        if (!localStorage.getItem('rooms'))
          localStorage.setItem(
            'rooms',
            JSON.stringify([
              { key: 'dev', who: ['One'], at: 2 },
              { key: 'gone', who: ['Gone'], at: 1 }
            ])
          )
      })
      let release!: () => void
      const delayed = new Promise<void>(done => {
        release = done
      })
      let requested = 0
      await page.route('**/rooms/known', async route => {
        requested++
        if (requested === 1) {
          await delayed
          await route.fulfill({ json: ['open', 'gone'] })
        } else await route.fulfill({ status: 503, body: '' })
      })
      const sealed = {
        v: 1,
        sealed: [
          { name: 'One', net: 4 },
          { name: 'Two', net: -4 }
        ],
        me: null,
        players: [],
        hand: null,
        skipIn: {}
      }
      const other = await page.context().newPage()
      try {
        for (const p of [page, other])
          await p.routeWebSocket(/\/ws\//, ws => {
            ws.onMessage(text => {
              if (String(text).includes('"hi"')) ws.send('{"hi":1}')
            })
            ws.send(JSON.stringify(sealed))
          })
        await page.goto(url)
        await expect(open).toBeVisible()
        await expect(
          page.getByRole('button', {
            name: lang === 'en' ? 'Other Rooms' : '다른 방'
          })
        ).toBeVisible()
        await expect.poll(() => requested).toBe(1)
        // Another real room page sees the sealed paper and updates this browser's history.
        await other.goto(`/t/dev?lang=${lang}`)
        await expect(
          other.getByRole('button', {
            name: lang === 'en' ? 'Play again' : '한 판 더'
          })
        ).toBeVisible()
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                (JSON.parse(localStorage.getItem('rooms')!) as YourRoom[])[0]
                  .over
            )
          )
          .toBe(true)
        await page.bringToFront()
        await expect(result).toBeVisible()
        await expect(expired).toBeVisible()
        release()
        // The response really took effect: the unchanged gone room was removed.
        await expect(expired).toHaveCount(0)
        await expect(result).toBeVisible()
        await expect(open).toHaveCount(0)
        expect(
          await page.evaluate(
            () => JSON.parse(localStorage.getItem('rooms')!) as YourRoom[]
          )
        ).toEqual([{ key: 'dev', who: ['One'], at: 2, over: true }])
        // A later temporary refresh failure still leaves a usable saved result.
        await page.reload()
        await expect.poll(() => requested).toBeGreaterThan(1)
        await expect(result).toBeVisible()
        await result.click()
        await page
          .getByRole('dialog')
          .getByRole('button', { name: /One/ })
          .click()
        await expect(
          page.getByRole('button', {
            name: lang === 'en' ? 'Play again' : '한 판 더'
          })
        ).toBeVisible()
        await page
          .getByRole('button', {
            name: lang === 'en' ? 'Leave' : '나가기',
            exact: true
          })
          .click()
        await expect(page).toHaveURL(url)
        await expect(result).toBeVisible()
      } finally {
        release()
        await other.close()
      }
    }
  )
}

test(
  'title.past-results: the same players on different evenings, and every other room, are reachable',
  { tag: ['@laptop', '@finger'] },
  async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    const rooms = Array.from({ length: 12 }, (_, i) => ({
      key: 'test' + i,
      who: i < 3 ? ['Player ' + i] : ['Alex', 'Jo'],
      over: i >= 3,
      at: Date.UTC(2026, 11, 30 - i, 12)
    }))
    await page.addInitScript(
      rooms => localStorage.setItem('rooms', JSON.stringify(rooms)),
      rooms
    )
    await page.route('**/rooms/known', r =>
      r.fulfill({ json: rooms.map(room => (room.over ? 'over' : 'open')) })
    )
    await page.goto('/?lang=en')
    await expect(
      page.getByRole('heading', { name: 'Poker Night' })
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Resume Room Player 0' })
    ).toBeVisible()
    await expect(page.getByText(/Alex/)).toHaveCount(0)
    const more = page.getByRole('button', { name: 'Other Rooms' })
    await more.click()
    const list = page.getByRole('dialog')
    await expect(list.getByRole('button', { name: /Player/ })).toHaveCount(2)
    await expect(list.getByText(/Alex/)).toHaveCount(0)
    await page.goBack()
    await expect(list).toHaveCount(0)
    await page.goForward()
    await expect(list.getByRole('button', { name: /Player/ })).toHaveCount(2)
    await page.reload()
    await expect(list.getByRole('button', { name: /Player/ })).toHaveCount(2)
    await page.goBack()
    await expect(list).toHaveCount(0)
    const scores = page.getByRole('button', { name: 'Past Results' })
    await scores.focus()
    await page.keyboard.press('Enter')
    const entries = list.getByRole('button', { name: /Alex, Jo/ })
    await expect(entries).toHaveCount(9)
    expect(new Set(await entries.allInnerTexts()).size).toBe(9)
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
    await expect(scores).toBeFocused()
    await page.goForward()
    await expect(entries).toHaveCount(9)
    await page.reload()
    await expect(entries).toHaveCount(9)
    await page.goBack()
    await expect(list).toHaveCount(0)
    await scores.click()
    await entries.last().click()
    await expect(page).toHaveURL(url => url.pathname === '/t/test11')
  }
)

test(
  'title.lists-room-results: an old live room view cannot reopen or forget a sealed paper',
  { tag: '@finger' },
  async ({ page }) => {
    const room = new Room()
    room.take('me', { t: 'sit', name: 'Me' })
    room.take('one', { t: 'sit', name: 'One' })
    const initial = room.view('me')
    room.take('two', { t: 'sit', name: 'Two' })
    const delayed = room.view('me')
    const unseated = room.view('visitor')
    room.seal()
    let slow!: WebSocketRoute
    await page.routeWebSocket(/\/ws\//, ws => {
      slow = ws
      ws.onMessage(raw => {
        if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(initial))
    })
    await page.route('**/rooms/known', route =>
      route.fulfill({ status: 503, body: '' })
    )
    await page.goto('/t/dev?lang=en')
    await expect(page.getByRole('heading', { name: 'One' })).toBeVisible()
    const sealed = await page.context().newPage()
    const title = await page.context().newPage()
    try {
      await sealed.routeWebSocket(/\/ws\//, ws => {
        ws.onMessage(raw => {
          if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
        })
        ws.send(JSON.stringify(room.view('me')))
      })
      await sealed.goto('/t/dev?lang=en')
      await expect(
        sealed.getByRole('button', { name: 'Play again' })
      ).toBeVisible()
      await title.route('**/rooms/known', route =>
        route.fulfill({ status: 503, body: '' })
      )
      await title.goto('/?lang=en')
      const result = title.getByRole('button', {
        name: 'Past Results',
        exact: true
      })
      await expect(result).toBeVisible()
      const records = () =>
        title.evaluate(
          () => JSON.parse(localStorage.getItem('rooms')!) as YourRoom[]
        )
      const before = await records()
      expect(before).toEqual([
        { key: 'dev', who: ['One'], at: expect.any(Number), over: true }
      ])
      slow.send(JSON.stringify(delayed))
      // The stale message really did reach the open viewer.
      await expect(page.getByRole('heading', { name: 'Two' })).toBeVisible()
      expect(await records()).toEqual(before)
      await expect(result).toBeVisible()
      slow.send(JSON.stringify(unseated))
      await expect(page.locator('.door-questions')).toBeVisible()
      expect(await records()).toEqual(before)
      await slow.close({ code: 4404 })
      await expect(page).toHaveURL('/?lang=en')
      expect(await records()).toEqual(before)
      await expect(result).toBeVisible()
    } finally {
      await sealed.close()
      await title.close()
    }
  }
)
