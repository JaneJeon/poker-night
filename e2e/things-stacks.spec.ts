import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { middle } from './hand.ts'

const WHO = ['Ann', 'Ben', 'Cam', 'Dan']
function roomAtBet(call: boolean) {
  const room = new Room()
  let seed = 71
  const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
  for (const id of WHO) {
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    room.heard[`${id} browser`] = Date.now()
  }
  const t = room.t
  E.deal(t, rng, Date.now(), WHO[0])
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const actor = () => t.hand!.seats[t.hand!.turn].id
  while (!t.hand!.due) E.act(t, actor(), { k: 'check' })
  E.nextCard(t)
  while (actor() !== WHO[0]) E.act(t, actor(), { k: 'check' })
  if (call) {
    E.act(t, actor(), { k: 'check' })
    E.act(t, actor(), { k: 'raise', to: 12 })
    while (actor() !== WHO[0]) E.act(t, actor(), { k: 'call' })
  }
  return room
}

const slots = (page: Page, own: boolean) =>
  page.evaluate(
    own =>
      Object.fromEntries(
        [
          ...document.querySelectorAll<HTMLElement>(
            own
              ? '.me .slot[data-col^=w]'
              : '.rival[data-id=Ann] .stock .col[data-k^=w]'
          )
        ].map(e => [
          e.dataset.col ?? e.dataset.k!,
          [...e.querySelectorAll<SVGGraphicsElement>('g.c[data-id]')].map(
            g => g.dataset.id!
          )
        ])
      ),
    own
  )

async function drag(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  await page.mouse.move(from.x, from.y)
  await page.waitForTimeout(80)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.waitForTimeout(80)
  await page.mouse.up()
}

for (const action of ['raise', 'call', 'exchange'])
  test(
    `stack.remade-only-at-deal: ${action === 'exchange' ? 'an exchange needs chips you have laid out' : `the selected stack pays ${action === 'call' ? 'part of a call' : 'a staged bet'}`}`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, browser, baseURL }) => {
      const call = action === 'call'
      let room = roomAtBet(call)
      const sockets = new Map<string, WebSocketRoute>()
      let move: E.Move | undefined
      const open = async (p: Page, id: string) => {
        await p.routeWebSocket(/\/ws\//, ws => {
          sockets.set(id, ws)
          ws.onMessage(raw => {
            const m = JSON.parse(String(raw)) as Message
            if (m.t === 'hi') return ws.send('{"hi":1}')
            if (m.t === 'hold' || m.t === 'look') {
              const glimpse = room.glance(id, m)
              if (glimpse)
                for (const [who, other] of sockets)
                  if (who !== id) other.send(JSON.stringify(glimpse))
              return
            }
            if (m.t === 'act') move = m.move as E.Move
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
        const observer = await context.newPage()
        await open(page, WHO[0])
        await open(observer, WHO[1])
        const views = [
          { page, own: true, initial: await slots(page, true) },
          { page: observer, own: false, initial: await slots(observer, false) }
        ]
        expect(views[0].initial.w0).toHaveLength(10)
        expect(views[0].initial.w1).toHaveLength(9)
        await drag(
          page,
          await middle(page.locator('.me .slot[data-col=w0]')),
          await middle(page.locator('.me .hand'))
        )
        await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(8)
        await expect(
          observer.locator('.rival[data-id=Ann] .stock .pick')
        ).toHaveAttribute('data-k', 'w0')
        for (const { page: p } of views)
          await p.evaluate(() => {
            window.stackFlights = []
            new MutationObserver(records => {
              for (const record of records)
                for (const e of record.addedNodes)
                  if (e instanceof HTMLElement || e instanceof SVGElement)
                    if (e.matches('[data-fly]'))
                      window.stackFlights.push(e.getAttribute('data-fly')!)
            }).observe(document.getElementById('air')!, { childList: true })
          })
        if (action === 'exchange') {
          const point = await observer
            .locator('.me .slot[data-col=r0]')
            .evaluate(e => {
              const rect = e.querySelector('.stack')!.getBoundingClientRect()
              const n = Number(e.style.getPropertyValue('--n0'))
              return {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.width * (0.694 - 0.384 - (n - 1) * 0.084) + 1
              }
            })
          await drag(
            observer,
            point,
            await middle(observer.locator('.rival[data-id=Ann] .own'))
          )
          await expect
            .poll(() => E.columnsOf(room.t, WHO[0])[2])
            .toEqual([9, 0])
          for (const { page: p, own, initial } of views) {
            await expect
              .poll(() => slots(p, own))
              .toEqual({ w0: initial.w0.slice(0, 9), w1: [] })
            await expect(p.locator('[data-fly]')).toHaveCount(0)
            const flights = await p.evaluate(() => window.stackFlights)
            expect(flights.filter(id => id === initial.w0[9])).toHaveLength(
              own ? 2 : 1
            )
            expect(
              flights.filter(id => initial.w0.slice(2, 9).includes(id))
            ).toHaveLength(own ? 7 : 0)
          }
          await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(0)
          await expect(
            observer.locator('.rival[data-id=Ann] .stock .pick')
          ).toHaveCount(0)
          await observer.reload()
          await expect
            .poll(async () =>
              Object.values(await slots(observer, false)).map(ids => ids.length)
            )
            .toEqual([9, 0])
          return
        }
        if (call) await page.locator('.keys [data-do=call]').click()
        else
          await drag(
            page,
            await middle(page.locator('.me .fore button').first()),
            await middle(page.locator('.pot .heap'))
          )
        await expect
          .poll(() => move)
          .toMatchObject({
            k: call ? 'call' : 'raise',
            c: [0, 0, call ? 12 : 8],
            source: {
              take: call ? { w0: 8, w1: 4 } : { w0: 8 },
              from: call ? { w0: 10, w1: 9 } : { w0: 10 }
            }
          })
        expect(E.columnsOf(room.t, WHO[0])[2]).toEqual(call ? [2, 5] : [2, 9])
        for (const { page: p, own, initial } of views) {
          const remaining = {
            w0: initial.w0.slice(0, 2),
            w1: initial.w1.slice(0, call ? 5 : 9)
          }
          await expect.poll(() => slots(p, own)).toEqual(remaining)
          await expect(p.locator('[data-fly]')).toHaveCount(0)
          const flights = await p.evaluate(() => window.stackFlights)
          const original = [...initial.w0, ...initial.w1]
          expect(flights.filter(id => original.includes(id)).sort()).toEqual(
            [...initial.w0.slice(2), ...initial.w1.slice(call ? 5 : 9)].sort()
          )
        }
        await observer.reload()
        await expect
          .poll(async () =>
            Object.values(await slots(observer, false)).map(ids => ids.length)
          )
          .toEqual(call ? [2, 5] : [2, 9])
      } finally {
        await context.close()
      }
    }
  )
declare global {
  interface Window {
    stackFlights: string[]
  }
}
