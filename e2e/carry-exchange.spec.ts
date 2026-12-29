import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

type Message = {
  t: string
  i?: string
  c?: E.Chips
  back?: E.Chips
  no?: number
  fromWon?: true
  with?: string
}
import { middle } from './hand.ts'

// The holder folds, the other two bet a black each, and the winner still has eight reds.
// The actual black pulled off the won heap is what must be exchanged.
function wonRoom(reds: number) {
  const room = new Room()
  const mixes: E.Chips[] = [
    [1, 0, 1],
    [0, reds, 21],
    [1, 8, 1]
  ]
  mixes.forEach((has, i) => {
    const id = String(i)
    E.sit(room.t, id, id)
    room.playerOf[id] = id
    room.heard[`${id} socket`] = Date.now()
    Object.assign(E.player(room.t, id), { has, chips: E.worth(has) })
  })
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  while (!h.due)
    E.act(t, turn(), turn() === '1' ? { k: 'fold' } : { k: 'check' })
  E.nextCard(t)
  E.act(t, turn(), { k: 'raise', to: 50, c: [1, 0, 0] })
  E.act(t, turn(), { k: 'call', c: [1, 0, 0] })
  while (!h.over) {
    if (h.due) E.nextCard(t)
    else E.act(t, turn(), { k: 'check' })
  }
  return room
}

for (const reds of [4, 5]) {
  test(
    `exchange.both-halves-before: a won black against ${reds} reds and twenty whites`,
    { tag: '@laptop' },
    async ({ page }) => {
      const room = wonRoom(reds)
      const t = room.t
      const id = t.hand!.over!.win
      const no = t.hand!.no
      const own = [...E.player(t, id).has] as E.Chips
      const other = [...E.player(t, '1').has] as E.Chips
      expect(id).toBe('2')
      expect(t.hand!.over!.got[id]).toEqual([2, 0, 3])
      expect(other).toEqual([0, reds, 20])
      const messages: Message[] = []
      const refusals: string[] = []
      await page.routeWebSocket(/\/ws\//, ws => {
        const view = (got?: string) =>
          ws.send(JSON.stringify({ ...room.view(id), ...(got ? { got } : {}) }))
        ws.onMessage(raw => {
          const message = JSON.parse(String(raw)) as Message
          if (message.t === 'hi') return ws.send('{"hi":1}')
          if (message.t === 'hold' || message.t === 'look') return
          messages.push(message)
          try {
            room.take(id, message)
            view(message.t === 'exchange' ? message.i : undefined)
          } catch (e) {
            const why = (e as Error).message
            refusals.push(why)
            ws.send(JSON.stringify({ no: why }))
          }
        })
        view()
      })
      await page.goto('/t/dev?lang=en')
      const heap = page.locator('.me button.won .heap')
      await expect(heap).toBeVisible()
      await expect(page.locator('.bar:not(.wait)')).toBeVisible()
      // Choose a point that belongs to a black in the pile, using the same topmost chip rule as the hand.
      const from = await heap.evaluate(el => {
        const chips = [...el.querySelectorAll<SVGGraphicsElement>('g.c')]
        const rects = chips.map(chip => ({
          colour: chip.dataset.c,
          rect: chip.firstElementChild!.getBoundingClientRect()
        }))
        for (const { colour, rect } of rects) {
          if (colour !== 'k') continue
          for (const a of [0.2, 0.5, 0.8])
            for (const b of [0.2, 0.5, 0.8]) {
              const x = rect.left + rect.width * a
              const y = rect.top + rect.height * b
              const hit = rects
                .filter(
                  ({ rect: r }) =>
                    x > r.left && x < r.right && y > r.top && y < r.bottom
                )
                .at(-1)
              if (hit?.colour === 'k') return { x, y }
            }
        }
        throw new Error('no black could be taken from the won heap')
      })
      const to = await middle(page.locator('.rival[data-id="1"] .own'))
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(to.x, to.y, { steps: 12 })
      await expect(page.locator('#air .hold>span g.c')).toHaveCount(1)
      await expect(page.locator('#air .hold>span g.c[data-c=k]')).toHaveCount(1)
      await expect(page.locator('#air .hold .tag')).toContainText('Exchange')
      await expect.poll(() => t.hand!.over!.stacked).toEqual([id])
      const mix = (selector: string) =>
        page
          .locator(selector)
          .evaluateAll(chips =>
            ['k', 'r', 'w'].map(
              colour =>
                chips.filter(chip => (chip as SVGElement).dataset.c === colour)
                  .length
            )
          )
      await expect
        .poll(() => mix('.me .purse .stock [data-aim] g[data-c]'))
        .toEqual([0, 4, 10])
      const tag = page.locator('#air .hold .tag')
      expect((await tag.innerText()).replace(/\s+/g, ' ').trim()).toMatch(
        /Exchange 1\s*→\s*4\s+10/
      )
      await page.mouse.up()
      await expect
        .poll(() => messages.filter(m => m.t === 'exchange'))
        .toEqual([
          expect.objectContaining({
            no,
            fromWon: true,
            from: id,
            seq: 0,
            with: '1',
            c: [1, 0, 0],
            back: [0, 4, 10]
          })
        ])
      expect(refusals).toEqual([])
      const returned: E.Chips = [0, 4, 10]
      const given: E.Chips = [1, 0, 0]
      const expected = E.plus(E.plus(own, given, -1), returned)
      const expectedOther = E.plus(E.plus(other, returned, -1), given)
      expect(E.stacks(t, id)).toEqual(expected)
      expect(E.stacks(t, '1')).toEqual(expectedOther)
      await expect(page.locator('#air .hold,[data-fly]')).toHaveCount(0)
      await expect.poll(() => mix('.me .purse .stock g.c')).toEqual(expected)
      await expect
        .poll(() => mix('.rival[data-id="1"] .own .stock g.c'))
        .toEqual(expectedOther)
    }
  )
}

test(
  'owe.short-of-a-colour: the main button shows the actual mixed exchange',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = new Room()
    const t = room.t
    for (const [i, has] of (
      [
        [1, 0, 1],
        [0, 4, 21]
      ] as E.Chips[]
    ).entries()) {
      const id = String(i)
      E.sit(t, id, id)
      room.playerOf[id] = id
      room.heard[`${id} socket`] = Date.now()
      Object.assign(E.player(t, id), { has, chips: E.worth(has) })
    }
    E.deal(t, () => 0, 0, '0', ['0', '1'])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    if (h.seats[h.turn].id === '0') E.act(t, '0', { k: 'check' })
    E.act(t, '1', { k: 'raise', to: 4 })
    expect(E.options(t, '0')?.call).toBe(4)
    expect(E.changer(t, '0', 0)?.get).toEqual([0, 4, 10])
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        const message = JSON.parse(String(raw)) as Message
        if (message.t === 'hi') return ws.send('{"hi":1}')
        if (message.t === 'exchange') room.take('0', message)
        ws.send(
          JSON.stringify({
            ...room.view('0'),
            ...(message.t === 'exchange' ? { got: message.i } : {})
          })
        )
      })
      ws.send(JSON.stringify(room.view('0')))
    })
    await page.goto('/t/dev?lang=en')
    const button = page.locator('.bar:not(.wait) [data-do=swap]')
    await expect(button).toBeVisible()
    expect((await button.innerText()).replace(/\s+/g, ' ')).toMatch(
      /→\s*4\s+10/
    )
    expect(
      await button
        .locator('g.c')
        .evaluateAll(chips => chips.map(chip => (chip as SVGElement).dataset.c))
    ).toEqual(['k', 'r', 'w'])
    // This is the real button; it accepts a press only once the new controls have settled.
    await page.waitForTimeout(380)
    await button.click()
    await expect.poll(() => E.player(t, '0').has).toEqual([0, 4, 10])
    await expect(page.locator('.keys [data-do=call]')).toContainText('Call 4')
  }
)
