import { expect, test, type Page } from '@playwright/test'
import { Room, type Message } from '../src/room.ts'
import { ME, roundTwo } from '../test/wager-fixture.ts'
import { settle } from './table.ts'

async function open(page: Page) {
  const room = new Room()
  room.t = roundTwo([
    [6, 13, 17],
    [4, 5, 20],
    [3, 7, 20],
    [3, 7, 19]
  ])
  for (const p of room.t.players) {
    room.playerOf[p.id] = p.id
    room.heard[`${p.id} socket`] = room.now
  }
  let broadcast: () => void
  await page.routeWebSocket(/\/ws\//, ws => {
    broadcast = () => ws.send(JSON.stringify(room.view(ME)))
    ws.onMessage(raw => {
      const message = JSON.parse(String(raw)) as Message
      if (message.t === 'hi') return ws.send('{"hi":1}')
      if (message.t === 'hold' || message.t === 'look') return
      room.take(ME, message)
      broadcast()
    })
    broadcast()
  })
  await page.clock.install()
  await page.goto('/t/dev?lang=en')
  await settle(page)
  return {
    remoteExchange() {
      room.take('~2', { t: 'swap', k: 1, with: ME, i: 'red-exchange' })
      broadcast()
    }
  }
}

test(
  'chip.moves-from-where-it-is: an incoming exchange keeps sparse red stacks and moves the received chip',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const room = await open(page)
    const r0 = page.locator('.me .slot[data-col=r0]')
    const r1 = page.locator('.me .slot[data-col=r1]')
    const main = page.locator('.bar [data-side=middle] button')
    const ids = async (slot: typeof r0) =>
      slot
        .locator('g.c')
        .evaluateAll(chips => chips.map(c => (c as HTMLElement).dataset.id!))
    expect(await ids(r0)).toHaveLength(10)
    expect(await ids(r1)).toHaveLength(3)
    const top = await r0
      .locator('g.c')
      .last()
      .evaluate(e => {
        const box = e.getBoundingClientRect()
        return { x: box.left + box.width / 2, y: box.top + box.height / 3 }
      })
    await page.mouse.click(top.x, top.y)
    await settle(page)
    const amount = Number(
      /Bet\s*(\d+)/.exec((await main.textContent()) ?? '')?.[1]
    )
    const selected = amount / 10
    expect(Number.isInteger(selected) && selected > 0 && selected < 10).toBe(
      true
    )
    await expect(r0.locator('.tag')).toHaveText(String(amount))
    await main.click()
    await settle(page)
    const first = await ids(r0)
    const last = await ids(r1)
    expect(first).toHaveLength(10 - selected)
    expect(last).toHaveLength(3)
    // The red we receive is the one on top of Sis's last red stack.
    const source = page
      .locator('.rival[data-id="~2"] .col[data-k=r0] g.c')
      .last()
    const red = await source.getAttribute('data-id')
    expect(red).toBeTruthy()
    const flight = await page.evaluateHandle(red => {
      const tracked = { seen: false }
      const observer = new MutationObserver(changes => {
        if (
          changes.some(change =>
            [...change.addedNodes].some(
              node =>
                node instanceof Element && node.getAttribute('data-fly') === red
            )
          )
        ) {
          tracked.seen = true
          observer.disconnect()
        }
      })
      observer.observe(document.getElementById('air')!, { childList: true })
      return tracked
    }, red)
    room.remoteExchange()
    await settle(page)
    expect(await ids(r0)).toEqual(first)
    expect(await ids(r1)).toEqual([...last, red])
    expect(await flight.evaluate(s => s.seen)).toBe(true)
    await flight.dispose()
  }
)
