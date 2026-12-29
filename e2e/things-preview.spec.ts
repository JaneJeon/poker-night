import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { packed } from '../src/stack-layout.ts'
import { middle } from './hand.ts'

function atBet(restored: boolean) {
  const room = new Room()
  let seed = 71
  const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
  for (const id of ['Ann', 'Ben', 'Cam', 'Dan']) {
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    room.heard[`${id} browser`] = Date.now()
  }
  const t = room.t
  E.deal(t, rng, Date.now(), 'Ann')
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const actor = () => t.hand!.seats[t.hand!.turn].id
  while (!t.hand!.due) E.act(t, actor(), { k: 'check' })
  E.nextCard(t)
  while (actor() !== 'Ann') E.act(t, actor(), { k: 'check' })
  // Cam already has enough whites, so exchanging a black asks for five reds.
  for (const [id, delta] of [
    ['Cam', 1],
    ['Dan', -1],
    ...(restored
      ? ([
          ['Ann', 1],
          ['Dan', -1]
        ] as const)
      : [])
  ] as const) {
    const p = E.player(t, id)
    p.has = E.plus(p.has, [0, 0, 1], delta)
    p.chips = E.worth(p.has)
    p.columns = packed(p.has)
  }
  return room
}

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

for (const mode of ['unrelated', 'selected', 'restored'])
  test(
    `unsaid.untouched-by-others: ${mode === 'unrelated' ? 'a trade of other colours does not withdraw the tell' : mode === 'selected' ? 'a trade of selected chips removes even a delayed tell' : 'a restored count cannot revive an old tell'}`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, browser, baseURL }) => {
      test.setTimeout(60_000)
      const unrelated = mode === 'unrelated'
      const restored = mode === 'restored'
      let room = atBet(restored)
      const sockets = new Map<string, WebSocketRoute>()
      let staged: unknown
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 1470, height: 800 },
        locale: 'en-US'
      })
      try {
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
                const glimpse = room.glance(id, m)
                if (glimpse) {
                  if (id === 'Ann' && m.t === 'hold') staged = glimpse
                  for (const [who, other] of sockets)
                    if (
                      who !== id &&
                      !(
                        restored &&
                        who === 'Cam' &&
                        id === 'Ann' &&
                        m.t === 'hold'
                      )
                    )
                      other.send(JSON.stringify(glimpse))
                }
                return
              }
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
        const observer = await context.newPage()
        const exchanger = await context.newPage()
        await open(page, 'Ann')
        await open(observer, 'Ben')
        await open(exchanger, 'Cam')
        const stock = observer.locator('.rival[data-id=Ann] .stock')
        const lifted = stock.locator('g.c.up1[data-id]')
        const ids = () =>
          lifted.evaluateAll(es => es.map(e => e.getAttribute('data-id')))
        await drag(
          page,
          await middle(
            page.locator(`.me .slot[data-col=${restored ? 'w1' : 'w0'}]`)
          ),
          await middle(page.locator('.me .hand'))
        )
        await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(8)
        await expect(lifted).toHaveCount(8)
        const selection = await ids()
        const delayed = staged
        const point = await exchanger
          .locator(`.me .slot[data-col=${unrelated ? 'k0' : 'r0'}]`)
          .evaluate(e => {
            const rect = e.querySelector('.stack')!.getBoundingClientRect()
            const n = Number(e.style.getPropertyValue('--n0'))
            return {
              x: rect.left + rect.width / 2,
              y: rect.top + rect.width * (0.694 - 0.384 - (n - 1) * 0.084) + 1
            }
          })
        await drag(
          exchanger,
          point,
          await middle(exchanger.locator('.rival[data-id=Ann] .own'))
        )
        if (unrelated) {
          await expect
            .poll(() => E.player(room.t, 'Ann').has)
            .toEqual([5, 3, 19])
          await expect(stock.locator('g.c[data-c=r]')).toHaveCount(3)
          await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(8)
          expect(await ids()).toEqual(selection)
          await expect(
            page.locator('.bar:not(.wait) [data-do=fold]')
          ).toBeVisible()
          await drag(
            page,
            await middle(page.locator('.me .fore button').first()),
            await middle(page.locator('.pot .heap'))
          )
          await expect.poll(() => E.columnsOf(room.t, 'Ann')[2]).toEqual([2, 9])
          await expect(lifted).toHaveCount(0)
          await expect(
            stock.locator('.col[data-k=w0] g.c[data-id]')
          ).toHaveCount(2)
        } else {
          await expect
            .poll(() => E.columnsOf(room.t, 'Ann')[2])
            .toEqual(restored ? [10, 0] : [9, 0])
          await expect(lifted).toHaveCount(0)
          await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(0)
          if (restored) {
            room.take('Cam', { t: 'swap', k: 2, with: 'Ann' })
            room = new Room({
              v: room.v + 1,
              text: room.text(),
              heard: room.heard
            })
            for (const [who, socket] of sockets)
              socket.send(JSON.stringify(room.view(who)))
            await expect(stock.locator('.col[data-k=w1] g.c')).toHaveCount(10)
          }
          // Deliver the former broadcast directly, even if the server would now reject it.
          sockets.get('Ben')!.send(JSON.stringify(delayed))
          await observer.waitForTimeout(150)
          await expect(lifted).toHaveCount(0)
        }
      } finally {
        await context.close()
      }
    }
  )
