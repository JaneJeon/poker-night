import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { atBet } from '../test/stack-layout-fixture.ts'
import { middle, type Point } from './hand.ts'

async function stackPoint(
  page: Page,
  column: string,
  count: number
): Promise<Point> {
  return page.locator(`.me .slot[data-col=${column}]`).evaluate((e, count) => {
    const r = e.querySelector('.stack')!.getBoundingClientRect()
    const n = Number(e.style.getPropertyValue('--n0'))
    const foot = r.top + r.width * 0.694
    const top = foot - r.width * (0.384 + (n - 1) * 0.084)
    const step = (foot - 3 - top) / Math.max(1, n - 0.5)
    return { x: r.left + r.width / 2, y: top + (count - 1) * step }
  }, count)
}

async function carry(page: Page, from: Point, to: Point) {
  await page.mouse.move(from.x, from.y)
  await page.waitForTimeout(80)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.waitForTimeout(80)
}

for (const mode of ['first', 'second', 'missing', 'cleared'])
  test(
    `exchange.from-real-chips: ${mode === 'first' ? 'the selected stack is needed' : mode === 'second' ? 'an untouched stack can pay instead' : mode === 'missing' ? 'the glimpse is missing' : 'the glimpse disappears while the quote is held'}`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, browser, baseURL }) => {
      test.setTimeout(60_000)
      let room = atBet()
      for (const p of room.t.players) room.heard[`${p.id} browser`] = Date.now()
      const sockets = new Map<string, WebSocketRoute>()
      let exchange: Message | undefined
      let lostHold = false
      const open = async (p: Page, id: string) => {
        await p.routeWebSocket(/\/ws\//, ws => {
          sockets.set(id, ws)
          room.heard[`${id} browser`] = Date.now()
          ws.onMessage(raw => {
            const m = JSON.parse(String(raw)) as Message
            // A live socket refreshes the room's presence, including on hello.
            room.heard[`${id} browser`] = Date.now()
            if (m.t === 'hi') return ws.send('{"hi":1}')
            if (m.t === 'hold' || m.t === 'look') {
              if (lostHold && id === 'Ann' && m.t === 'hold') return
              const glimpse = room.glance(id, m)
              if (glimpse)
                for (const [who, other] of sockets)
                  if (who !== id) other.send(JSON.stringify(glimpse))
              return
            }
            if (m.t === 'exchange') exchange = m
            room.take(id, m)
            room = new Room({
              v: room.v + 1,
              text: room.text(),
              heard: room.heard
            })
            for (const [who, other] of sockets)
              other.send(JSON.stringify(room.view(who)))
          })
          ws.send(JSON.stringify(room.view(id)))
        })
        await p.goto('/t/dev?lang=en')
        await expect(p.locator('.me .purse')).toBeVisible()
        await p.waitForTimeout(450)
      }
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 1470, height: 800 },
        locale: 'en-US'
      })
      try {
        const ben = await context.newPage()
        await open(page, 'Ann')
        await open(ben, 'Ben')
        const stock = ben.locator('.rival[data-id=Ann] .stock')
        const lifted = () =>
          stock
            .locator('.col.pick')
            .evaluateAll(es =>
              Object.fromEntries(
                es.map(
                  e =>
                    [
                      e.getAttribute('data-k')!,
                      e.querySelectorAll('.up1').length
                    ] as const
                )
              )
            )
        const selected = mode === 'first' ? 'w0' : 'w1'
        await carry(
          page,
          await stackPoint(page, selected, 8),
          await middle(page.locator('.me .hand'))
        )
        await page.mouse.up()
        await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(8)
        await expect.poll(lifted).toEqual({ [selected]: 8 })
        if (mode === 'missing') {
          lostHold = true
          await ben.reload()
          await expect(stock).toBeVisible()
          await expect.poll(lifted).toEqual({})
        }
        await carry(
          ben,
          await stackPoint(ben, 'r0', 1),
          await middle(ben.locator('.rival[data-id=Ann] .own'))
        )
        await expect(ben.locator('.hold .tag')).toHaveText(
          /Exchange 1\s*→\s*10/
        )
        if (mode === 'cleared') {
          await expect.poll(lifted).toEqual({ w0: 10, w1: 8 })
          lostHold = true
          // The hint ceases to be visible after the offer, without a room act.
          // The exact monetary quote still stands, and the placement is re-evaluated.
          const glimpse = room.glance('Ann', {
            t: 'hold',
            x: [0, 0, 0],
            atNews: room.t.news?.n ?? 0
          })
          sockets.get('Ben')!.send(JSON.stringify(glimpse))
        }
        const preserve = mode === 'second'
        const expected = preserve ? { w0: 10 } : { w0: 1, w1: 9 }
        const visible =
          mode === 'first'
            ? { w0: 8, w1: 9 }
            : preserve
              ? { w0: 10, w1: 8 }
              : expected
        await expect.poll(lifted).toEqual(visible)
        await ben.mouse.up()
        await expect
          .poll(() => exchange)
          .toMatchObject({
            t: 'exchange',
            with: 'Ann',
            from: 'Ben',
            seq: 0,
            c: [0, 1, 0],
            back: [0, 0, 10]
          })
        if (mode === 'missing' || mode === 'cleared')
          expect(exchange?.recipientHold).toBeUndefined()
        else
          expect(exchange?.recipientHold).toMatchObject({
            take: { [selected]: 8 },
            from: { [selected]: mode === 'first' ? 10 : 9 },
            generation: room.stackGeneration
          })
        await expect.poll(() => room.t.news?.recipientSource).toEqual(expected)
        expect(E.columnsOf(room.t, 'Ann')[2]).toEqual(
          preserve ? [0, 9] : [9, 0]
        )
        expect(E.player(room.t, 'Ann').has).toEqual([4, 9, 9])
        expect(E.player(room.t, 'Ben').has).toEqual([4, 7, 29])
        await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(
          preserve ? 8 : 0
        )
        if (preserve) {
          await expect.poll(lifted).toEqual({ w1: 8 })
          await expect(
            page.locator('.bar:not(.wait) [data-do=fold]')
          ).toBeVisible()
          await carry(
            page,
            await middle(page.locator('.me .fore button').first()),
            await middle(page.locator('.pot .heap'))
          )
          await page.mouse.up()
          await expect.poll(() => E.columnsOf(room.t, 'Ann')[2]).toEqual([0, 1])
        }
      } finally {
        await context.close()
      }
    }
  )
