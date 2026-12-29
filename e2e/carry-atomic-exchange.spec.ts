import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import type { Message, Room } from '../src/room.ts'
import { roomWith } from '../test/exchange-fixture.ts'
import { capturedRoundOne } from '../test/heap-exchange-fixture.ts'
import { middle } from './hand.ts'

async function open(page: Page, room: Room, me: string, quoted = true) {
  for (const p of room.t.players) room.heard[p.id + ' socket'] = Date.now()
  const messages: Message[] = []
  let send: (got?: string) => void = () => {}
  await page.routeWebSocket(/\/ws\//, socket => {
    send = got =>
      socket.send(
        JSON.stringify({
          ...room.view(me),
          ...(!quoted ? { exchangeSeq: undefined } : {}),
          ...(got ? { got } : {})
        })
      )
    socket.onMessage(raw => {
      const m = JSON.parse(String(raw)) as { t: string } & Record<
        string,
        unknown
      >
      if (m.t === 'hi') return socket.send('{"hi":1}')
      if (m.t === 'hold' || m.t === 'look') return
      messages.push(m)
      try {
        room.take(me, m)
        if (m.t === 'exchange' && typeof m.i === 'string') return send(m.i)
      } catch (e) {
        socket.send(JSON.stringify({ no: (e as Error).message }))
      }
      send()
    })
    send()
  })
  await page.goto('/t/dev?lang=en')
  await expect(page.locator('.bar:not(.wait)')).toBeVisible()
  return { messages, send: () => send() }
}

async function carry(page: Page, colour: string, place: string) {
  const from = await middle(
    page.locator(`.me .slot[data-col="${colour}0"] g.c`).last()
  )
  const to = await middle(page.locator(place))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 12 })
  return page.locator('#air .hold .tag')
}

test(
  'drag.offer-stays-the-same: another exchange changes the sender preference',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([1, 0, 10], [0, 5, 20], [0, 1, 0])
    const { messages, send } = await open(page, room, '0')
    const tag = await carry(page, 'k', '.rival[data-id="1"] .own')
    await expect(tag).toHaveText(/Exchange 1\s*→\s*5/)
    room.take('2', { t: 'swap', k: 1, with: '0' })
    send()
    await expect(
      page.locator('.me .purse .stock .slot[data-arg=w] g.c')
    ).toHaveCount(0)
    await expect(tag).toHaveText(/Exchange 1\s*→\s*5/)
    await page.mouse.up()
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          with: '1',
          from: '0',
          seq: 0,
          c: [1, 0, 0],
          back: [0, 5, 0],
          no: null
        })
      ])
    expect(room.t.players.map(p => p.has)).toEqual([
      [0, 6, 0],
      [1, 0, 20],
      [0, 0, 10]
    ])
  }
)

test(
  'drag.offer-stays-the-same: a heap exchange survives a change of turn',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
    const t = room.t
    E.deal(t, () => 0, Date.now(), '0', ['0', '1', '2'])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    E.act(t, h.seats[h.turn].id, { k: 'raise', to: 4 })
    while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'call' })
    E.nextCard(t)
    const first = h.seats[h.turn].id
    const me = h.seats[(h.turn + 1) % h.seats.length].id
    const { messages, send } = await open(page, room, me)
    const tag = await carry(page, 'r', '.pot .heap')
    await expect(tag).toHaveText(/Exchange 1\s*→\s*10/)
    room.take(first, { t: 'act', move: { k: 'check' }, no: h.no, n: h.n })
    send()
    await expect(page.locator('.bar:not(.wait) [data-do=check]')).toBeVisible()
    await expect(tag).toHaveText(/Exchange 1\s*→\s*10/)
    const n = h.n
    await page.mouse.up()
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          with: 'pot',
          from: me,
          seq: 0,
          c: [0, 1, 0],
          back: [0, 0, 10],
          no: h.no
        })
      ])
    expect(h.n).toBe(n)
    expect(h.pot).toEqual([0, 1, 5])
  }
)

test(
  'owe.short-of-a-colour: the main button chooses the exchange needed for the call',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([4, 8, 20], [4, 8, 20])
    const t = room.t
    E.deal(t, () => 0, Date.now(), '0', ['0', '1'])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const me = h.seats[h.turn].id
    const other = h.seats[1 - h.turn].id
    E.swap(t, me, 3, other)
    E.swap(t, me, 1, other)
    E.act(t, me, { k: 'raise', to: 4 })
    E.act(t, other, { k: 'raise', to: 86 })
    expect(E.player(t, me).has).toEqual([5, 2, 25])
    expect(h.pot).toEqual([0, 8, 12])
    expect(E.view(t, me, () => true).changes[1]?.canQuote).toBe(false)
    const { messages } = await open(page, room, me)
    const button = page.locator('.bar:not(.wait) [data-do=swap]')
    await expect(button).toHaveText(/→\s*5/)
    await page.waitForTimeout(380)
    await page.keyboard.press('Space')
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          with: other,
          from: me,
          seq: 0,
          c: [1, 0, 0],
          back: [0, 5, 0],
          no: h.no
        })
      ])
    expect(h.pot).toEqual([0, 8, 12])
    await expect(page.locator('.keys [data-do=call]')).toContainText('Call 82')
  }
)

test(
  'exchange.both-halves-before: an existing stack excludes the uncollected won heap',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([1, 4, 11], [1, 4, 11], [0, 5, 20])
    const t = room.t
    E.deal(t, () => 0, Date.now(), '0', ['0', '1'])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    const turn = () => h.seats[h.turn].id
    E.act(t, turn(), { k: 'raise', to: 4, c: [0, 0, 4] })
    E.act(t, turn(), { k: 'call', c: [0, 0, 4] })
    E.nextCard(t)
    E.act(t, turn(), { k: 'raise', to: 6, c: [0, 0, 6] })
    E.act(t, turn(), { k: 'call', c: [0, 0, 6] })
    E.nextCard(t)
    while (!h.over) E.act(t, turn(), { k: 'check' })
    const me = h.over.win
    const { messages } = await open(page, room, me)
    await expect(page.locator('.me button.won')).toBeVisible()
    const tag = await carry(page, 'k', '.rival[data-id="2"] .own')
    await expect(tag).toHaveText(/Exchange 1\s*→\s*4\s+10/)
    await page.mouse.up()
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          with: '2',
          from: me,
          seq: 0,
          c: [1, 0, 0],
          back: [0, 4, 10],
          no: h.no
        })
      ])
    expect(h.over.stacked).toBeUndefined()
    await expect(page.locator('.me button.won')).toBeVisible()
  }
)

test(
  'button.must-have-stood: a press keeps its exact exchange quote when the holder changes chips',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([1, 0, 1], [0, 4, 21], [0, 0, 10])
    const t = room.t
    E.deal(t, () => 0, Date.now(), '0', ['0', '1'])
    const h = t.hand!
    for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
    E.nextCard(t)
    if (h.seats[h.turn].id === '0') E.act(t, '0', { k: 'check' })
    E.act(t, '1', { k: 'raise', to: 4 })
    const { messages, send } = await open(page, room, '0')
    const button = page.locator('.bar:not(.wait) [data-do=swap]')
    await expect(button).toHaveText(/→\s*4\s+10/)
    await page.waitForTimeout(380)
    const point = await middle(button)
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    room.take('2', { t: 'swap', k: 2, with: '1' })
    const saved = room.text()
    send()
    await expect(
      page.locator('.rival[data-id="1"] .own .stock g.c[data-c=r]')
    ).toHaveCount(3)
    await expect(page.locator('[data-do=swap]')).toHaveText(/→\s*4\s+10/)
    await page.mouse.up()
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          with: '1',
          from: '0',
          seq: 0,
          c: [1, 0, 0],
          back: [0, 4, 10],
          no: h.no
        })
      ])
    expect(room.text()).toBe(saved)
  }
)

test(
  'lost.said-once: a held quote cannot acquire another tab’s exchange sequence',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([1, 8, 0], [0, 5, 20], [0, 0, 10])
    const { messages, send } = await open(page, room, '0')
    const tag = await carry(page, 'k', '.rival[data-id="1"] .own')
    await expect(tag).toHaveText(/Exchange 1\s*→\s*4\s+10/)
    room.take('0', {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '2',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: null,
      i: 'other-tab'
    })
    const saved = room.text()
    send()
    await expect(tag).not.toContainText('Exchange')
    await page.mouse.up()
    await expect(page.locator('#air .hold,[data-fly]')).toHaveCount(0)
    expect(messages).toEqual([])
    expect(room.text()).toBe(saved)
    const fresh = await carry(page, 'k', '.rival[data-id="1"] .own')
    await expect(fresh).toHaveText(/Exchange 1\s*→\s*4\s+10/)
    await page.mouse.up()
    await expect
      .poll(() => messages.filter(m => m.t === 'exchange'))
      .toEqual([
        expect.objectContaining({
          from: '0',
          seq: 1,
          with: '1',
          c: [1, 0, 0],
          back: [0, 4, 10]
        })
      ])
  }
)

test(
  'lost.said-once: an old server does not enable the new page to send individual swaps',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = roomWith([1, 8, 0], [0, 5, 20])
    const { messages } = await open(page, room, '0', false)
    const saved = room.text()
    const tag = await carry(page, 'k', '.rival[data-id="1"] .own')
    await expect(tag).not.toContainText('Exchange')
    await page.mouse.up()
    await expect(page.locator('#air .hold,[data-fly]')).toHaveCount(0)
    expect(messages).toEqual([])
    expect(room.text()).toBe(saved)
  }
)

test(
  'act.not-offered-if-impossible: the unallocated paid chips are not an ordinary exchange target',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = capturedRoundOne()
    const { messages } = await open(page, room, '1')
    expect(E.splitBets(room.t.hand!).complete).toBe(false)
    const saved = room.text()
    const tag = await carry(page, 'r', '.pot .heap')
    await expect(tag).not.toContainText('Exchange')
    await page.mouse.up()
    await expect(page.locator('#air .hold,[data-fly]')).toHaveCount(0)
    expect(messages).toEqual([])
    expect(room.text()).toBe(saved)
  }
)

test(
  'owe.short-of-a-colour: two safe quotes replace the unavailable red change',
  { tag: '@laptop' },
  async ({ page }) => {
    const room = capturedRoundOne()
    const me = '2'
    const h = room.t.hand!
    const { messages } = await open(page, room, me)
    const button = page.locator('.bar:not(.wait) [data-do=swap]')
    await expect(button).toHaveText(/→\s*5/)
    await page.waitForTimeout(380)
    await button.click()
    await expect(button).toHaveText(/→\s*10/)
    await page.waitForTimeout(380)
    await button.click()
    await expect(page.locator('.bar:not(.wait) [data-do=call]')).toContainText(
      'Call 41'
    )
    expect(messages.filter(m => m.t === 'exchange')).toEqual([
      expect.objectContaining({
        from: me,
        seq: 0,
        with: 'pot',
        c: [1, 0, 0],
        back: [0, 5, 0],
        no: h.no,
        fromBets: true
      }),
      expect.objectContaining({
        from: me,
        seq: 1,
        with: 'pot',
        c: [0, 1, 0],
        back: [0, 0, 10],
        no: h.no,
        fromBets: true
      })
    ])
    expect(messages.filter(m => m.t === 'swap')).toEqual([])
    expect(E.exact(E.player(room.t, me).has, 45, false)).toEqual([0, 4, 5])
  }
)
