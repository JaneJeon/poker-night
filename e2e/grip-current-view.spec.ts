import { expect, test, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle } from './hand.ts'
import { settle } from './table.ts'

test.use({ viewport: { width: 402, height: 681 } })
const ABOVE = 54

function thirdRound() {
  const t = E.newTable()
  const ids = ['0', '1', '2', '3']
  for (const id of ids) E.sit(t, id, `P${id}`)
  E.deal(t, () => 0, 0, '0', ids)
  const h = t.hand!
  const active = () => h.seats[h.turn].id
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  E.act(t, active(), { k: 'raise', to: 4 })
  while (!h.due) E.act(t, active(), { k: 'call' })
  E.nextCard(t)
  E.act(t, active(), { k: 'raise', to: 10, c: [0, 1, 0] })
  while (!h.due) E.act(t, active(), { k: 'call', c: [0, 1, 0] })
  E.nextCard(t)
  return { t, h, active }
}

type Message =
  | { t: 'act'; move: E.Move; i: string }
  | { t: 'swap'; k: number; with: string; i: string }
  | { t: 'hi' | 'hold' | 'look' }

for (const mode of [
  'same return with a new swap sequence',
  'newer unavailable return',
  'offline release',
  'reconnected release',
  'remote lifted chips',
  'seat claimed by another device'
] as const)
  test(
    `chip.keeps-entered-offer: a carried black stays exact as room views arrive (${mode})`,
    { tag: '@finger' },
    async ({ page }) => {
      const { t, h, active } = thirdRound()
      expect(active()).toBe('1')
      expect(h.pot).toEqual([0, 4, 20])
      const messages: Message[] = []
      let line: WebSocketRoute
      let connections = 0
      let online = true
      let got: string | null = null
      const show = () =>
        line.send(
          JSON.stringify({
            ...E.view(t, '0', () => true),
            me: '0',
            skipIn: {},
            got
          })
        )
      await page.routeWebSocket(/\/ws\//, ws => {
        line = ws
        connections++
        ws.onMessage(raw => {
          const m = JSON.parse(String(raw)) as Message
          if (m.t === 'hi') return ws.send('{"hi":1}')
          if (m.t !== 'act' && m.t !== 'swap') return
          messages.push(m)
          if (m.t === 'swap') E.swap(t, '0', m.k, m.with)
          else E.act(t, '0', m.move)
          got = m.i ?? null
          show()
        })
        if (online) show()
      })
      await page.clock.install()
      await page.goto('/t/dev?lang=en')
      await settle(page)
      const pointer = await hand(page, true)
      const black = page.locator('.slot[data-col=k0] g.c').last()
      const id = await black.getAttribute('data-id')
      await pointer.down(
        await middle(page.locator('.slot[data-col=k0] .stack'))
      )
      const heap = await middle(page.locator('.pot .heap'))
      await pointer.move({ x: heap.x, y: heap.y + ABOVE })
      const held = page.locator('.hold')
      const label = held.locator('.tag')
      const quote = /Exchange\s*1\s*→\s*4\s+10/
      await expect(held).toHaveAttribute('data-c', '1,0,0')
      await expect(label).toHaveText(quote)

      if (
        mode.endsWith('return') ||
        mode === 'same return with a new swap sequence'
      ) {
        // The check occupies the screen, but the subsequent exchange views have arrived.
        E.act(t, active(), { k: 'check' })
        show()
        await page.clock.runFor(60)
        E.swap(t, '2', 1, 'pot')
        show()
        if (mode === 'newer unavailable return') {
          E.swap(t, '3', 1, 'pot')
          show()
        }
        await page.clock.runFor(60)
        // The displayed quote is still the old one. Its actual latest feasibility decides release.
        await expect(label).toHaveText(quote)
      }
      if (mode === 'offline release' || mode === 'reconnected release') {
        online = false
        await line!.close({ code: 1013 })
        await page.clock.runFor(2200)
        await expect.poll(() => connections).toBeGreaterThan(1)
        await expect(page.locator('.me .say')).toContainText('Connection lost')
        await expect(held).toHaveAttribute('data-c', '1,0,0')
        if (mode === 'reconnected release') {
          online = true
          show()
          await settle(page)
          await expect(label).toHaveText(quote)
        }
      }
      if (mode === 'remote lifted chips') {
        // The remote player holds a black while our black's landing outline is shown.
        line!.send(
          JSON.stringify({ held: { id: '2', x: [1, 0, 0], no: h.no, n: h.n } })
        )
        await expect(
          page.locator('.rival[data-id="2"] .stock g.c.up1[data-c=k]')
        ).toHaveCount(1)
        await expect(label).toHaveText(quote)
      }

      if (mode === 'seat claimed by another device') {
        line!.send(
          JSON.stringify({
            ...E.view(t, 'other', () => true),
            me: null,
            was: '0',
            skipIn: {}
          })
        )
        await expect(page.locator('.purse')).toHaveCount(0)
        await expect(held).toHaveCount(0)
        await pointer.up()
        expect(messages).toHaveLength(0)
        return
      }
      const before = [...E.player(t, '0').has] as E.Chips
      await pointer.up()
      if (mode === 'offline release') {
        online = true
        show()
      }
      await settle(page)
      await expect(held).toHaveCount(0)
      if (mode === 'offline release' || mode === 'newer unavailable return') {
        expect(messages).toEqual([])
        expect(E.player(t, '0').has).toEqual(before)
        await expect(
          page.locator(`.slot[data-col=k0] g.c[data-id="${id}"]`)
        ).toHaveCount(1)
      } else {
        const by =
          mode === 'same return with a new swap sequence' ? [0, 1] : [0]
        expect(messages).toMatchObject(
          by.map(k => ({ t: 'swap', k, with: 'pot' }))
        )
        expect(E.player(t, '0').has).toEqual(
          E.plus(E.plus(before, [-1, 0, 0]), [0, 4, 10])
        )
      }
    }
  )
