import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

// The real solo room, with a deterministic next bot decision. No intercepted table messages.
test(
  'the solo bot lifts the chips it is going to bet',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = new Room()
    room.playerOf.me = 'me'
    const { t } = room
    let seed = 71
    const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    for (const id of ['me', '~0', '~1', '~2']) E.sit(t, id, id)
    E.deal(t, rng, Date.now(), 'me')
    for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const actor = () => t.hand!.seats[t.hand!.turn].id
    while (!t.hand!.due) E.act(t, actor(), { k: 'check' })
    E.nextCard(t)
    while (actor() !== '~0') E.act(t, actor(), { k: 'check' })
    await page.addInitScript(text => {
      localStorage.setItem('solo', JSON.stringify({ v: 1, text }))
      const native = crypto.getRandomValues.bind(crypto)
      Object.defineProperty(crypto, 'getRandomValues', {
        value: (a: Uint32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>) => {
          if (a instanceof Uint32Array) {
            a.fill(0)
            return a
          }
          return native(a)
        }
      })
    }, room.text())
    const start = Date.now()
    await page.clock.install({ time: start })
    await page.clock.pauseAt(start + 60_000)
    await page.goto('/solo?lang=en')
    await page.clock.runFor(100)
    const stock = page.locator('.rival[data-id="~0"] .stock')
    await expect(stock).toBeVisible()
    const last = stock.locator('.col[data-k=w1] g.c[data-id]')
    const initial = await last.evaluateAll(es =>
      es.map(e => e.getAttribute('data-id')!)
    )
    expect(initial).toHaveLength(9)
    const lifted = stock.locator('g.c.up1[data-id]')
    for (let i = 0; i < 25 && !(await lifted.count()); i++)
      await page.clock.runFor(100)
    expect(
      await lifted.evaluateAll(es => es.map(e => e.getAttribute('data-id')))
    ).toEqual(initial.slice(-2))
    await page.clock.runFor(1800)
    await expect(last).toHaveCount(7)
    await expect(lifted).toHaveCount(0)
    expect(
      await last.evaluateAll(es => es.map(e => e.getAttribute('data-id')))
    ).toEqual(initial.slice(0, 7))
  }
)
