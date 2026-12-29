import { expect, test, type Page, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'
import { middle } from './hand.ts'
import { sourceFor } from '../src/stack-layout.ts'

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
          room.heard[`${id} browser`] = Date.now()
          ws.onMessage(raw => {
            const m = JSON.parse(String(raw)) as Message
            // A live socket refreshes the room's presence, including on hello.
            room.heard[`${id} browser`] = Date.now()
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
test(
  'a different stack generation is recovered without inventing a chip journey',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = roomAtBet(false)
    E.act(room.t, 'Ann', {
      k: 'raise',
      to: 8,
      c: [0, 0, 8],
      source: sourceFor(E.columnsOf(room.t, 'Ann'), { w0: 8 })
    })
    const capable = room.view('Ben')
    // A legacy server still spreads unknown player fields but does not advertise the contract.
    const {
      stackSources: _capability,
      stackGeneration: _generation,
      ...legacy
    } = capable as typeof capable & {
      stackSources?: boolean
      stackGeneration?: number
    }
    let socket: WebSocketRoute | undefined
    await page.routeWebSocket(/\/ws\//, ws => {
      socket = ws
      ws.onMessage(raw => {
        if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(capable))
    })
    await page.goto('/t/dev?lang=en')
    const layout = async () =>
      Object.values(await slots(page, false)).map(ids => ids.length)
    await expect.poll(layout).toEqual([2, 9])
    await page.evaluate(() => {
      window.stackFlights = []
      new MutationObserver(records => {
        for (const record of records)
          for (const e of record.addedNodes)
            if (e instanceof Element && e.matches('[data-fly]'))
              window.stackFlights.push(e.getAttribute('data-fly')!)
      }).observe(document.getElementById('air')!, { childList: true })
    })
    for (const [view, counts] of [
      [legacy, [10, 1]],
      [capable, [2, 9]]
    ] as const) {
      socket!.send(JSON.stringify(view))
      await expect.poll(layout).toEqual(counts)
      await expect(page.locator('[data-fly]')).toHaveCount(0)
    }
    // The observer missed the first reset. The repaired snapshot has no columnReset left.
    const old = JSON.parse(room.text()) as { stackGeneration?: number }
    delete old.stackGeneration
    const reopened = new Room({
      v: 18,
      text: JSON.stringify(old),
      heard: room.heard
    })
    const later = new Room({ v: 19, text: reopened.text(), heard: room.heard })
    socket!.send(JSON.stringify(later.view('Ben')))
    await expect.poll(layout).toEqual([10, 1])
    await expect(page.locator('[data-fly]')).toHaveCount(0)
    expect(await page.evaluate(() => window.stackFlights)).toEqual([])
  }
)

test(
  'a hand left holding chips during a generation change cannot say the old bet',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = roomAtBet(false)
    let socket: WebSocketRoute | undefined
    const said: Message[] = []
    await page.routeWebSocket(/\/ws\//, ws => {
      socket = ws
      ws.onMessage(raw => {
        const m = JSON.parse(String(raw)) as Message
        if (m.t === 'hi') ws.send('{"hi":1}')
        else said.push(m)
      })
      ws.send(JSON.stringify(room.view('Ann')))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.me .purse')).toBeVisible()
    await page.waitForTimeout(450)
    const from = await middle(page.locator('.me .slot[data-col=w0]'))
    const pot = await middle(page.locator('.pot .heap'))
    await page.mouse.move(from.x, from.y)
    await page.waitForTimeout(80)
    await page.mouse.down()
    await page.mouse.move(pot.x, pot.y, { steps: 8 })
    await expect(page.locator('.hold g.c[data-id]')).not.toHaveCount(0)
    const old = JSON.parse(room.text()) as { stackGeneration?: number }
    delete old.stackGeneration
    const reopened = new Room({
      v: 18,
      text: JSON.stringify(old),
      heard: room.heard
    })
    socket!.send(JSON.stringify(reopened.view('Ann')))
    await expect(page.locator('.hold')).toHaveCount(0)
    await expect(page.locator('[data-fly]')).toHaveCount(0)
    await page.mouse.up()
    await page.waitForTimeout(100)
    expect(said.filter(m => m.t === 'act')).toEqual([])
    await expect
      .poll(async () =>
        Object.values(await slots(page, true)).map(ids => ids.length)
      )
      .toEqual([10, 9])
  }
)

test(
  'switching generation settles a flight already in the air',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = roomAtBet(false)
    let socket: WebSocketRoute | undefined
    await page.addInitScript(() => {
      // Hold only a real chip flight unfinished so the reset must settle it.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const animate = Element.prototype.animate
      Element.prototype.animate = function (frames, options) {
        const a = animate.call(this, frames, options)
        if (this.matches('[data-fly]')) a.pause()
        return a
      }
    })
    await page.routeWebSocket(/\/ws\//, ws => {
      socket = ws
      ws.onMessage(raw => {
        if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(room.view('Ann')))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.me .purse')).toBeVisible()
    await page.waitForTimeout(450)
    await drag(
      page,
      await middle(page.locator('.me .slot[data-col=w0]')),
      await middle(page.locator('.me .hand'))
    )
    await expect(page.locator('[data-fly]')).toHaveCount(8)
    const old = JSON.parse(room.text()) as { stackGeneration?: number }
    delete old.stackGeneration
    const recovered = new Room({
      v: 18,
      text: JSON.stringify(old),
      heard: room.heard
    })
    socket!.send(JSON.stringify(recovered.view('Ann')))
    await expect(page.locator('[data-fly]')).toHaveCount(0)
    await expect(page.locator('.me .fore g.c[data-id]')).toHaveCount(0)
    await expect(
      page.locator('.me .slot[data-col=w0] g.c[data-id]')
    ).toHaveCount(10)
    expect(
      await page
        .locator('.me .slot[data-col=w0] g.c[data-id]')
        .evaluateAll(es =>
          es.every(e => Number(getComputedStyle(e).opacity) > 0)
        )
    ).toBe(true)
  }
)

declare global {
  interface Window {
    stackFlights: string[]
  }
}
