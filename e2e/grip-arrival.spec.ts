import { expect, test, type Locator } from '@playwright/test'
import * as E from '../src/engine.ts'
import { hand, middle, type Point } from './hand.ts'
import { settle } from './table.ts'

// The room extends the cloth and each person's drop target by this much.
const TARGET_PAD = 10

type Box = NonNullable<Awaited<ReturnType<Locator['boundingBox']>>>
async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  expect(box).not.toBeNull()
  return box!
}
const inside = (box: Box, p: Point, pad = 0) =>
  p.x > box.x - pad &&
  p.x < box.x + box.width + pad &&
  p.y > box.y - pad &&
  p.y < box.y + box.height + pad
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height

// The carried drawing's transform gives the point used to aim it. The actual
// chip must cover that point as well as overlap the place it is offered to.
const anchor = (held: Locator): Promise<Point> =>
  held.evaluate(e => {
    const transform = new DOMMatrixReadOnly(getComputedStyle(e).transform)
    return { x: transform.m41, y: transform.m42 }
  })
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
    async ({ page }, info) => {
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
      const source = page.locator('.slot[data-col=r0] .stack')
      const red = source.locator('g.c').last()
      const id = await red.getAttribute('data-id')
      expect(id).toBeTruthy()
      const pointer = await hand(page, true)
      const held = page.locator('.hold')
      const heldRed = held.locator(':scope > span g.c[data-c=r]')
      const label = held.locator('.tag')
      const lane = page.locator('.me .lane')
      const pile = page.locator('.pot')
      const clothHere = page.locator('.me .spot.here')
      const betHere = page.locator('.me .side.here')
      const person = (id: string) => page.locator(`.rival[data-id="${id}"]`)
      const recipient = mode.startsWith('recipient')
      const oldTarget = recipient ? person('0').locator('.who') : lane
      const startingBox = await boxOf(oldTarget)
      const picked = await middle(source)
      await pointer.down(picked)
      await expect(held).toHaveAttribute('data-c', '0,1,0')
      const lift = picked.y - (await anchor(held)).y
      expect(lift).toBeGreaterThan(0)
      const moveTo = (at: Point) => pointer.move({ x: at.x, y: at.y + lift })
      const point = {
        x: Math.round(startingBox.x + startingBox.width / 2),
        // Start near the upper edge of the cloth, where a new row can move
        // the pile beneath the same chip. The edge case is close to the
        // boundary that a tiny movement will cross after the join.
        y: Math.round(
          recipient
            ? startingBox.y + startingBox.height / 2
            : startingBox.y - (mode === 'edge wobble' ? 0 : TARGET_PAD / 2)
        )
      }
      const occupied = async (at: Point, place: Locator, pad = 0) => {
        await expect(held).toHaveAttribute('data-c', '0,1,0')
        await expect(heldRed).toHaveCount(1)
        await expect(heldRed).toHaveAttribute('data-id', id!)
        const aim = await anchor(held)
        // Measure the chip's body. Its printed pattern extends farther than the chip.
        const chip = await boxOf(heldRed.locator(':scope > :first-child'))
        const target = await boxOf(place)
        expect(aim.x).toBeCloseTo(at.x, 0)
        expect(aim.y).toBeCloseTo(at.y, 0)
        expect(inside(chip, aim)).toBe(true)
        expect(inside(target, aim, pad)).toBe(true)
        expect(overlaps(chip, target)).toBe(true)
        return { aim, chip, target }
      }
      const withdrawn = async () => {
        await expect(label).toHaveText('10')
        await expect(clothHere).toHaveCount(0)
        await expect(betHere).toHaveCount(0)
        await expect(page.locator('.rival .stock.here')).toHaveCount(0)
      }
      await moveTo(point)
      const initial = await occupied(
        point,
        oldTarget,
        recipient ? 0 : TARGET_PAD
      )
      if (recipient) {
        await expect(label).toContainText('Exchange')
        await expect(person('0').locator('.stock.here')).toHaveCount(1)
        await expect(clothHere).toHaveCount(0)
      } else {
        await expect(label).toHaveText('10')
        await expect(clothHere).toHaveCount(1)
        await expect(betHere).toHaveCount(0)
      }

      const observer = () => E.view(table, '0', () => true)
      const before = structuredClone(
        observer().players.map(p => ({ id: p.id, has: p.has }))
      )
      if (mode === 'resize') {
        await page.setViewportSize({ width: 402, height: 701 })
        await settle(page)
      } else if (mode !== 'unchanged') {
        E.sit(table, '2', 'P2')
        show()
        await settle(page)
        await expect(person('2')).toBeVisible()
      }

      const newTarget = recipient ? person('2').locator('.who') : pile
      if (mode !== 'unchanged') {
        const relocated = await occupied(point, newTarget)
        const oldNow = await boxOf(oldTarget)
        expect(inside(oldNow, relocated.aim, TARGET_PAD)).toBe(false)
        await info.attach('carried target geometry', {
          body: JSON.stringify({ initial, relocated, oldNow }),
          contentType: 'application/json'
        })
        if (mode !== 'resize') await withdrawn()
      }

      if (
        mode === 'wobble' ||
        mode === 'recipient wobble' ||
        mode === 'unchanged'
      ) {
        const wobble = { x: point.x + 1, y: point.y }
        await moveTo(wobble)
        if (mode === 'unchanged') {
          await occupied(wobble, oldTarget, TARGET_PAD)
          await expect(clothHere).toHaveCount(1)
        } else {
          await occupied(wobble, newTarget)
          await withdrawn()
        }
      }
      if (mode === 'edge wobble') {
        const newLane = await boxOf(lane)
        const edge = newLane.y - TARGET_PAD
        const wobble = { x: point.x, y: Math.ceil(edge) + 1 }
        expect(point.y).toBeLessThan(edge)
        expect(wobble.y - point.y).toBeLessThan((await boxOf(source)).width / 4)
        await moveTo(wobble)
        const across = await occupied(wobble, lane, TARGET_PAD)
        await withdrawn()
        await moveTo(point)
        const returned = await occupied(point, pile)
        await withdrawn()
        await info.attach('edge wobble geometry', {
          body: JSON.stringify({ edge, across, returned }),
          contentType: 'application/json'
        })
      }
      if (mode === 'fresh entry') {
        const away = await middle(lane)
        await moveTo(away)
        const departed = await occupied(away, lane)
        await expect(label).toHaveText('10')
        await expect(clothHere).toHaveCount(1)
        await moveTo(point)
        const entered = await occupied(point, pile)
        await expect(label).toHaveText('Bet 10')
        await expect(betHere).toHaveCount(1)
        await info.attach('fresh entry geometry', {
          body: JSON.stringify({ departed, entered }),
          contentType: 'application/json'
        })
      }
      if (mode === 'recipient fresh entry') {
        const away = await middle(oldTarget)
        await moveTo(away)
        const departed = await occupied(away, oldTarget)
        await expect(person('0').locator('.stock.here')).toHaveCount(1)
        await moveTo(point)
        const entered = await occupied(point, newTarget)
        await expect(label).toContainText('Exchange')
        await expect(person('2').locator('.stock.here')).toHaveCount(1)
        await info.attach('fresh entry geometry', {
          body: JSON.stringify({ departed, entered }),
          contentType: 'application/json'
        })
      }
      expect(messages).toHaveLength(0)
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
