import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle } from './hand.ts'
import { settle } from './table.ts'

const ABOVE = 54
const tag = '@finger'

test.use({ viewport: { width: 402, height: 681 } })

type Message = (
  | { t: 'hi' | 'hold' | 'look' }
  | { t: 'act'; move: E.Move }
  | { t: 'swap'; k: number; with?: string }
) & { i: string }

// Use the real rules and a synthetic socket whose other seats can act while the finger stays still.
for (const mode of [
  'exchange',
  'stationary turn change',
  'tiny move',
  'fresh entry',
  'withdrawn',
  'bet'
] as const)
  test(
    `pile.keeps-the-offer, pile.outline-says-which: a red carried over the heap (${mode})`,
    { tag },
    async ({ page }) => {
      const t = E.newTable()
      const ids = ['0', '1', '2', '3']
      for (const id of ids) E.sit(t, id, `P${id}`)
      E.deal(t, () => 0, 0, '0', ids)
      const h = t.hand!
      const active = () => h.seats[h.turn].id
      for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
      E.nextCard(t)
      E.act(t, active(), { k: 'raise', to: 4 })
      while (!h.due) E.act(t, active(), { k: 'call' })
      E.nextCard(t)
      expect(active()).toBe('1')
      expect(h.pot).toEqual([0, 0, 20])
      if (mode === 'bet') {
        while (active() !== '0') E.act(t, active(), { k: 'check' })
      }
      const messages: Message[] = []
      let show = () => {}
      let got: string | null = null
      await page.routeWebSocket(/\/ws\//, ws => {
        show = () =>
          ws.send(
            JSON.stringify({
              ...E.view(t, '0', () => true),
              me: '0',
              skipIn: {},
              got,
              deal: !!h.due
            })
          )
        ws.onMessage(raw => {
          const m = JSON.parse(String(raw)) as Message
          if (m.t === 'hi') return ws.send('{"hi":1}')
          if (m.t !== 'act' && m.t !== 'swap') return
          messages.push(m)
          if (m.t === 'act') E.act(t, '0', m.move)
          else E.swap(t, '0', m.k, m.with)
          got = m.i
          show()
        })
        show()
      })
      await page.clock.install()
      await page.goto('/t/dev?lang=en')
      await settle(page)
      const red = page.locator('.slot[data-col=r0] g.c').last()
      const id = await red.getAttribute('data-id')
      const pointer = await hand(page, true)
      await pointer.down(
        await middle(page.locator('.slot[data-col=r0] .stack'))
      )
      const heap = await middle(page.locator('.pot .heap'))
      await pointer.move({ x: heap.x, y: heap.y + ABOVE })
      const held = page.locator('.hold')
      const label = held.locator('.tag')
      const bet = page.locator('.me .side.b')
      const number = page.locator('.pot .sum span')
      const carried = async (mine: boolean) => {
        await expect(held).toHaveAttribute('data-c', '0,1,0')
        await expect(page.locator('.purse .n')).toHaveText('285')
        await expect(number).toHaveText('20')
        if (mine) {
          await expect(label).toHaveText('Bet 10')
          await expect(bet.locator('.ghost[data-aim] [data-c=r]')).toHaveCount(
            1
          )
          await expect(page.locator('.pot [data-aim]')).toHaveCount(0)
        } else {
          await expect(label).toContainText('Exchange')
          await expect(page.locator('.pot [data-aim]')).not.toHaveCount(0)
          await expect(page.locator('.purse .soon g[data-c=w]')).toHaveCount(10)
          await expect(bet.locator('[data-aim]')).toHaveCount(0)
        }
      }
      await carried(mode === 'bet')
      if (mode !== 'bet') {
        E.act(t, active(), { k: 'check' })
        show()
        await settle(page)
        await carried(false)
      }
      if (mode === 'withdrawn') {
        // Both real exchanges consume all 20 whites of the loose heap.
        for (const id of ['1', '2']) {
          E.swap(t, id, 1, 'pot')
          show()
          await settle(page)
          if (id === '1') await carried(false)
        }
        expect(h.pot).toEqual([0, 2, 0])
        await expect(held).toHaveAttribute('data-c', '0,1,0')
        await expect(label).toHaveText('10')
        await expect(page.locator('.purse .soon g[data-c=w]')).toHaveCount(0)
        await expect(page.locator('.pot [data-aim]')).toHaveCount(0)
        await expect(number).toHaveText('20')
      }
      if (mode !== 'exchange' && mode !== 'bet') {
        while (active() !== '0') {
          E.act(t, active(), { k: 'check' })
          show()
          await settle(page)
        }
        if (mode === 'withdrawn') {
          await expect(label).toHaveText('10')
          await expect(bet.locator('[data-aim]')).toHaveCount(0)
        } else await carried(false)
      }
      if (mode === 'tiny move') {
        await pointer.move({ x: heap.x + 3, y: heap.y + ABOVE })
        await carried(false)
      }
      if (mode === 'fresh entry') {
        const home = await middle(page.locator('.purse'))
        await pointer.move({ x: home.x, y: home.y + ABOVE })
        await expect(label).toHaveText('10')
        await pointer.move({ x: heap.x, y: heap.y + ABOVE })
        await carried(true)
      }
      await pointer.up()
      await settle(page)
      await expect(held).toHaveCount(0)
      await expect(number).toHaveText('20')
      if (mode === 'withdrawn') {
        expect(messages).toEqual([])
        await expect(page.locator('.me .why')).toHaveText('No change')
        expect(h.pot).toEqual([0, 2, 0])
        expect(E.player(t, '0').has).toEqual([4, 8, 15])
        await expect(page.locator('.purse .n')).toHaveText('295')
        await expect(
          page.locator(`.slot[data-col=r0] g.c[data-id="${id}"]`)
        ).toHaveCount(1)
      } else if (mode !== 'bet' && mode !== 'fresh entry') {
        expect(messages).toMatchObject([{ t: 'swap', k: 1, with: 'pot' }])
        expect(h.pot).toEqual([0, 1, 10])
        expect(E.player(t, '0').has).toEqual([4, 7, 25])
        await expect(page.locator('.purse .n')).toHaveText('295')
        await expect(
          page.locator(`.pot .heap g.c[data-id="${id}"]`)
        ).toHaveCount(1)
      } else {
        expect(messages).toMatchObject([
          { t: 'act', move: { k: 'raise', to: 10, c: [0, 1, 0] } }
        ])
        expect(h.pot).toEqual([0, 1, 20])
        expect(E.player(t, '0').has).toEqual([4, 7, 15])
        await expect(page.locator('.purse .n')).toHaveText('285')
        await expect(bet.locator(`g.c[data-id="${id}"]`)).toHaveCount(1)
      }
    }
  )
