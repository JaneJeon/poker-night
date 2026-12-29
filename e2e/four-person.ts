import { expect, type Page, type TestInfo } from '@playwright/test'
import type { Said } from '../src/app/things/said.ts'
import type { Glimpse } from '../src/wire.ts'

export type Seat = {
  page: Page
  newClient: boolean
  lang: 'en' | 'ko'
  name: string
  title: string
  seen: Said | null
  glimpses: {
    who: string
    kind: 'held' | 'lifts'
    amount: number
    n: number
    v?: number
  }[]
  sent: string[]
}
const langs = {
  en: {
    make: 'New room',
    name: 'Your name',
    sit: 'Sit down',
    choose: 'Pick two',
    show: 'Show these two',
    deal: 'Deal',
    check: 'Check',
    next: 'Next hand',
    bet: (n: number) => `Bet ${n}`,
    raise: (n: number) => `Raise to ${n}`,
    call: (n: number) => `Call ${n}`
  },
  ko: {
    make: '방 만들기',
    name: '이름',
    sit: '들어가기',
    choose: '두 장 고르세요',
    show: '이 두 장 오픈',
    deal: '카드 돌리기',
    check: '체크',
    next: '다음 판',
    bet: (n: number) => `베팅 ${n}`,
    raise: (n: number) => `레이즈 ${n}`,
    call: (n: number) => `콜 ${n}`
  }
}
export function watch(s: Seat) {
  s.page.on('websocket', ws => {
    const legacy = new URL(ws.url()).pathname.startsWith('/ws/')
    ws.on('framereceived', ({ payload }) => {
      if (typeof payload !== 'string') return
      if (legacy) {
        if (!payload.startsWith('{')) return
        const m = JSON.parse(payload) as Said & {
          held?: { id: string; x: number[]; n: number; v?: number }
          look?: { id: string; i: number[]; n: number; v?: number }
        }
        if (m.players) s.seen = m
        if (m.held)
          s.glimpses.push({
            who: m.held.id,
            kind: 'held',
            amount: m.held.x.reduce((a, b) => a + b, 0),
            n: m.held.n,
            v: m.held.v
          })
        if (m.look)
          s.glimpses.push({
            who: m.look.id,
            kind: 'lifts',
            amount: m.look.i.length,
            n: m.look.n,
            v: m.look.v
          })
      } else if (payload.startsWith('42[')) {
        const event = JSON.parse(payload.slice(2)) as
          ['said', Said] | ['glimpse', string, Glimpse]
        if (event[0] === 'said') s.seen = event[1]
        if (event[0] === 'glimpse') {
          const [, who, g] = event
          s.glimpses.push({
            who,
            kind: 'held' in g ? 'held' : 'lifts',
            amount:
              'held' in g ? g.held.reduce((a, b) => a + b, 0) : g.lifts.length,
            n: g.n,
            v: g.v
          })
        }
      }
    })
    ws.on('framesent', ({ payload }) => {
      if (typeof payload !== 'string') return
      if (legacy && payload.startsWith('{')) {
        const m = JSON.parse(payload) as { t?: string }
        if (m.t) s.sent.push(m.t)
      } else if (payload.startsWith('42') && payload.includes('"say"')) {
        const event = JSON.parse(payload.slice(payload.indexOf('['))) as [
          string,
          { t?: string }
        ]
        if (event[1]?.t) s.sent.push(event[1].t)
      }
    })
  })
}
export const fact = (name: string, value: unknown) =>
  console.log('OBSERVED', JSON.stringify({ name, value }))
export const w = (s: Seat) => langs[s.lang]
export const button = (s: Seat, name: string) =>
  s.page.getByRole('button', { name, exact: true })
const actButton = (s: Seat, name: string, kind: string) =>
  s.newClient
    ? button(s, name)
    : s.page.locator(`.bar:not(.wait) .keys [data-do="${kind}"]:enabled`)
export async function sit(s: Seat) {
  if (s.newClient) {
    await s.page.getByRole('textbox', { name: w(s).name }).fill(s.name)
    await button(s, w(s).sit).click()
  } else {
    await s.page.locator('#name').fill(s.name)
    await s.page.locator('.seat form button').click()
  }
  await expect
    .poll(() =>
      s.seen?.players.some(p => p.id === s.seen?.me && p.name === s.name)
    )
    .toBe(true)
}
export function privacy(seats: Seat[], hidden: number) {
  for (const s of seats) {
    const h = s.seen!.hand!
    const own = h.seats.find(p => p.id === s.seen!.me)!
    expect(own.down?.length).toBe(hidden)
    expect(own.down?.every(c => typeof c === 'number')).toBe(true)
    for (const other of h.seats.filter(p => p.id !== s.seen!.me)) {
      expect(other.down).toBeNull()
      expect(other.hidden).toBe(hidden)
    }
  }
}
export async function stills(seats: Seat[], info: TestInfo, moment: string) {
  for (const s of seats)
    await s.page.screenshot({
      path: info.outputPath(`${moment}-${s.title}.png`)
    })
}
async function point(s: Seat, selector: string, near = true) {
  return s.page.locator(selector).evaluateAll(
    (things, near) =>
      things
        .map(e => {
          const r = e.getBoundingClientRect()
          return {
            x: r.x + r.width * 0.5,
            y: r.y + r.height * 0.25,
            z: +getComputedStyle(e).zIndex
          }
        })
        .filter(p => p.y > innerHeight / 2 === near)
        .sort((a, b) => b.z - a.z)[0],
    near
  )
}
export async function choose(s: Seat) {
  if (s.newClient) {
    await expect(s.page.getByText(w(s).choose, { exact: true })).toBeVisible()
    for (let i = 0; i < 2; i++) {
      const card = await point(s, '.thing[data-at="hand"]')
      await s.page.mouse.click(card.x, card.y + 4)
      await expect(s.page.locator('.thing[data-at="spots"]')).toHaveCount(i + 1)
    }
    await button(s, w(s).show).click()
  } else {
    const fan = s.page.locator('.choosing .fan [data-do="mark"]')
    await expect(fan).toHaveCount(4)
    for (let i = 0; i < 2; i++) {
      await fan.first().click()
      await expect(s.page.locator('.choosing .pub .sel')).toHaveCount(i + 1)
    }
    const show = actButton(s, w(s).show, 'choose')
    await show.waitFor()
    await s.page.waitForTimeout(380)
    await show.click()
  }
  await expect
    .poll(() => s.seen!.hand!.seats.find(p => p.id === s.seen!.me)!.ready)
    .toBe(true)
}
export async function press(s: Seat, label: string, kind: string) {
  const b = actButton(s, label, kind)
  await b.waitFor({ timeout: 15000 })
  if (!s.newClient) await s.page.waitForTimeout(380)
  await b.click()
}
export async function stage(
  s: Seat,
  kind: 'black' | 'red' | 'white',
  n: number
) {
  expect(s.newClient).toBe(true)
  for (let i = 0; i < n; i++) {
    const before = await s.page.locator('.thing[data-at="cloth"]').count()
    const chip = await point(s, `.thing[data-at="stacks"][data-id^="${kind}"]`)
    expect(chip).toBeTruthy()
    await s.page.mouse.click(chip.x, chip.y)
    await expect(s.page.locator('.thing[data-at="cloth"]')).toHaveCount(
      before + 1
    )
  }
}
export async function newPeek(s: Seat) {
  const edge = await s.page
    .locator('[data-private-peek="true"]')
    .evaluateAll(cards => {
      const front = [...cards].sort(
        (a, b) =>
          +getComputedStyle(b.parentElement!).zIndex -
          +getComputedStyle(a.parentElement!).zIndex
      )[0]
      const r = front.getBoundingClientRect()
      return { x: r.x + r.width * 0.25, y: r.y + r.height * 0.9 }
    })
  await s.page.mouse.click(edge.x, edge.y)
}
export function peerPeek(observer: Seat, subject: Seat) {
  return observer.newClient
    ? observer.page.locator('[data-other-peek="true"]').count()
    : observer.page
        .locator(`.rival[data-id="${subject.seen!.me}"] .b.held`)
        .count()
}
export async function redPositions(s: Seat) {
  return s.page
    .locator('.thing[data-at="stacks"][data-id^="red"]')
    .evaluateAll(chips =>
      chips.map(e => ({
        id: (e as HTMLElement).dataset.id!,
        y: e.getBoundingClientRect().y
      }))
    )
}
async function legacyTop(s: Seat) {
  const slot = s.page.locator('.me .purse .slot[data-arg="r"]').first()
  let p = { x: 0, y: 0 }
  // Each browser has its own card-landing pace. Point again once this old table starts accepting hands.
  await expect
    .poll(
      async () => {
        const chip = (await slot.locator('g.c').last().boundingBox())!
        p = { x: chip.x + chip.width / 2, y: chip.y + chip.height * 0.32 }
        await s.page.mouse.move(p.x - 10, p.y - 10)
        await s.page.mouse.move(p.x, p.y)
        return slot.evaluate(e =>
          Number((e as HTMLElement).style.getPropertyValue('--u'))
        )
      },
      { timeout: 12000 }
    )
    .toBe(1)
  return p
}
export async function holdOffTurn(s: Seat) {
  const from = s.newClient
    ? await point(s, '.thing[data-at="stacks"][data-id^="red"]')
    : await legacyTop(s)
  expect(from).toBeTruthy()
  await s.page.mouse.move(from.x, from.y)
  await s.page.mouse.down()
  await s.page.mouse.move(from.x + 14, from.y - 36)
  await expect(
    s.page.locator(
      s.newClient ? '.thing[data-at="fingers"]' : '.hold > span g.c'
    )
  ).toHaveCount(1)
  return async () => {
    await s.page.mouse.move(from.x, from.y)
    await s.page.mouse.up()
  }
}
export async function heldBy(observer: Seat, subject: Seat) {
  return observer.newClient
    ? (observer.glimpses
        .filter(
          g =>
            g.who === subject.seen!.me &&
            g.kind === 'held' &&
            g.n === observer.seen?.hand?.n &&
            g.v === observer.seen?.v
        )
        .at(-1)?.amount ?? 0)
    : observer.page
        .locator(`.rival[data-id="${subject.seen!.me}"] .stock .pick`)
        .count()
}

export async function losePeekRelease(s: Seat) {
  let drop = false
  let missed = 0
  await s.page.routeWebSocket(/\/ws\//, ws => {
    const server = ws.connectToServer()
    ws.onMessage(payload => {
      if (drop && typeof payload === 'string') {
        const say = JSON.parse(payload) as { t?: string; i?: number[] }
        if (say.t === 'look' && say.i?.length === 0) {
          missed++
          return
        }
      }
      server.send(payload)
    })
    server.onMessage(payload => ws.send(payload))
  })
  return {
    start: () => {
      drop = true
    },
    stop: () => {
      drop = false
    },
    count: () => missed
  }
}

export function describePeople(seats: Seat[]) {
  fact(
    'four fictional people in the actual room',
    seats.map(s => ({
      seat: s.title,
      players: s.seen!.players.map(p => ({
        name: p.name,
        chips: p.chips,
        on: p.on
      }))
    }))
  )
}
