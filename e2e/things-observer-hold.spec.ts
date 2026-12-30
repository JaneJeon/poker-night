import { expect, test, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

function atBet() {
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
  return room
}

test(
  'unsaid.untouched-by-others: a remote hold ends when its colour changes',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = atBet()
    let socket: WebSocketRoute
    await page.routeWebSocket(/\/ws\//, ws => {
      socket = ws
      ws.onMessage(raw => {
        const message = JSON.parse(String(raw)) as { t: string }
        if (message.t === 'hi') ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(room.view('Ben')))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.cloth .buttons')).toBeVisible()
    const stock = page.locator('.thing[data-place="stacks:Ann"]')
    const lifted = stock.and(page.locator('[data-raised=true]'))
    const send = (message: unknown) => socket.send(JSON.stringify(message))
    const hold = room.glance('Ann', { t: 'hold', x: [0, 0, 8] })
    if (!hold || !('held' in hold)) throw new Error('Expected hold')
    send(hold)
    await expect(lifted).toHaveCount(8)

    // A black for reds does not touch Ann's held whites.
    E.swap(room.t, 'Cam', 0, 'Ann')
    send(room.view('Ben'))
    await expect(stock.and(page.locator('[data-id^=red]'))).toHaveCount(3)
    await expect(lifted).toHaveCount(8)

    // Ann still has enough whites to pay 8, but the actual held chips may have moved.
    E.swap(room.t, 'Ben', 1, 'Ann')
    send(room.view('Ben'))
    await expect(stock.and(page.locator('[data-id^=white]'))).toHaveCount(9)
    await expect(lifted).toHaveCount(0)

    // Accept a fresh feasible hold and ignore an impossible delayed one.
    send(room.glance('Ann', { t: 'hold', x: [0, 0, 1] }))
    await expect(lifted).toHaveCount(1)
    send({ held: { ...hold.held, x: [0, 0, 19] } })
    await page.waitForTimeout(100)
    await expect(lifted).toHaveCount(1)
    send(room.glance('Ann', { t: 'hold', x: [0, 0, 0] }))
    await expect(lifted).toHaveCount(0)
  }
)
