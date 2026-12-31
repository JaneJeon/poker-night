import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle } from './hand.ts'
import { settle } from './table.ts'

const ABOVE = 54
test.use({ viewport: { width: 402, height: 681 } })

// The actor is the second seat. A newcomer appears between this actor and the first seat.
// Both players already have cards; the newcomer only sits down.
for (const mode of [
  'unchanged',
  'release',
  'wobble',
  'edge wobble',
  'fresh entry',
  'recipient release',
  'recipient wobble',
  'recipient fresh entry',
  'resize'
] as const)
  test(
    `chip.keeps-entered-offer: the table can move while a red is carried (${mode})`,
    { tag: '@finger' },
    async ({ page }) => {
      const table = E.newTable()
      for (const id of ['0', '1']) E.sit(table, id, `P${id}`)
      E.deal(table, () => 0, 0, '0', ['0', '1'])
      const cards = table.hand!
      const active = () => cards.seats[cards.turn].id
      for (const seat of cards.seats)
        E.pick(table, seat.id, seat.down.slice(0, 2))
      E.nextCard(table)
      while (!cards.due) E.act(table, active(), { k: 'check' })
      E.nextCard(table)
      if (active() !== '1') E.act(table, active(), { k: 'check' })
      expect(active()).toBe('1')

      type Message =
        | { t: 'act'; move: E.Move; i: string }
        | { t: 'swap'; k: number; with: string; i: string }
        | { t: 'hi' | 'hold' | 'look' }
      const messages: Message[] = []
      let show = () => {}
      let got: string | null = null
      await page.routeWebSocket(/\/ws\//, ws => {
        show = () =>
          ws.send(
            JSON.stringify({
              ...E.view(table, '1', () => true),
              me: '1',
              skipIn: {},
              got
            })
          )
        ws.onMessage(raw => {
          const msg = JSON.parse(String(raw)) as Message
          if (msg.t === 'hi') return ws.send('{"hi":1}')
          if (msg.t !== 'act' && msg.t !== 'swap') return
          messages.push(msg)
          if (msg.t === 'act') E.act(table, '1', msg.move)
          else E.swap(table, '1', msg.k, msg.with)
          got = msg.i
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
      const point = {
        x: 201,
        y:
          (mode.startsWith('recipient')
            ? 45
            : mode === 'edge wobble'
              ? 281
              : 275) + ABOVE
      }
      await pointer.move(point)
      const held = page.locator('.hold')
      const label = held.locator('.tag')
      await expect(held).toHaveAttribute('data-c', '0,1,0')
      await expect(label).toContainText(
        mode.startsWith('recipient') ? 'Exchange' : '10'
      )
      expect(await page.locator('.me .spot.here').count()).toBe(
        mode.startsWith('recipient') ? 0 : 1
      )

      const observer = () => E.view(table, '0', () => true)
      const before = structuredClone(
        observer().players.map(p => ({ id: p.id, has: p.has }))
      )
      if (mode === 'resize') {
        await page.setViewportSize({ width: 402, height: 701 })
        await settle(page)
        await expect(held).toHaveAttribute('data-c', '0,1,0')
      } else if (mode !== 'unchanged') {
        E.sit(table, '2', 'P2')
        show()
        await settle(page)
        await expect(page.locator('.rival[data-id="2"]')).toBeVisible()
        await expect(held).toHaveAttribute('data-c', '0,1,0')
        await expect(label).toHaveText('10')
      }

      if (mode !== 'unchanged') {
        const y = point.y - ABOVE
        if (mode.startsWith('recipient')) {
          const newcomer = (await page
            .locator('.rival[data-id="2"] .who')
            .boundingBox())!
          expect(y).toBeGreaterThan(newcomer.y - 10)
          expect(y).toBeLessThan(newcomer.y + newcomer.height + 10)
        } else {
          const pile = (await page.locator('.pot').boundingBox())!
          const cloth = (await page.locator('.me .lane').boundingBox())!
          expect(y).toBeGreaterThan(pile.y - 2)
          expect(y).toBeLessThan(pile.y + pile.height + 2)
          expect(y).toBeLessThan(cloth.y - 10)
        }
      }

      if (
        mode === 'wobble' ||
        mode === 'recipient wobble' ||
        mode === 'unchanged'
      )
        await pointer.move({ x: point.x + 1, y: point.y })
      if (mode === 'edge wobble') {
        await pointer.move({ x: point.x, y: point.y + 3 })
        await expect(page.locator('.me .spot.here')).toHaveCount(0)
        await pointer.move(point)
        await expect(label).toHaveText('10')
      }
      if (mode === 'fresh entry') {
        await pointer.move({ x: point.x, y: point.y + 80 })
        await expect(label).toHaveText('10')
        await pointer.move(point)
        await expect(label).toHaveText('Bet 10')
      }
      if (mode === 'recipient fresh entry') {
        await pointer.move({ x: point.x, y: point.y + 130 })
        await pointer.move(point)
        await expect(label).toContainText('Exchange')
      }
      await pointer.up()
      await settle(page)
      await expect(held).toHaveCount(0)

      const paid = observer().hand!.seats.find(s => s.id === '1')!.bet
      if (mode === 'fresh entry') {
        expect(messages).toMatchObject([
          { t: 'act', move: { k: 'raise', to: 10, c: [0, 1, 0] } }
        ])
        expect(paid).toBe(10)
      } else if (mode === 'recipient fresh entry') {
        expect(messages).toMatchObject([{ t: 'swap', k: 1, with: '2' }])
        expect(paid).toBe(0)
        expect(observer().players.find(p => p.id === '0')!.has).toEqual(
          before[0].has
        )
        expect(observer().players.find(p => p.id === '2')!.has).toEqual([
          4, 9, 10
        ])
      } else {
        expect(messages).toHaveLength(0)
        expect(paid).toBe(0)
        expect(
          observer()
            .players.slice(0, 2)
            .map(p => ({ id: p.id, has: p.has }))
        ).toEqual(before)
        if (mode === 'unchanged')
          await expect(
            page.locator(`.me .fore g.c[data-id="${id}"]`)
          ).toHaveCount(1)
        else
          await expect(
            page.locator(`.slot[data-col=r0] g.c[data-id="${id}"]`)
          ).toHaveCount(1)
      }
    }
  )
