import { expect, type Page } from '@playwright/test'

interface RoomView {
  me: string
  players: { id: string; on: boolean }[]
  hand: {
    no: number
    n: number
    street: number
    seats: { id: string; down: (number | null)[] | null }[]
  }
}
interface Replacement {
  before: RoomView | null
  after: RoomView | null
  closed: number | null
  received: number | null
  lost: number[]
  away: number[]
}
interface Probe {
  latest: RoomView | null
  outage: Replacement | null
}
interface WatchedWindow extends Window {
  replacementProbe: Probe
}

// The browser sees close and the first new room view on the same monotonic clock as its warning.
// An opened socket or a successful health request does not mean the table has been received yet.
export async function watchReplacement(page: Page) {
  await page.addInitScript(() => {
    const probe: Probe = { latest: null, outage: null }
    ;(window as unknown as WatchedWindow).replacementProbe = probe
    const Socket = window.WebSocket
    window.WebSocket = class extends Socket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols)
        let hasRoom = false
        this.addEventListener('message', event => {
          if (typeof event.data !== 'string') return
          const view = JSON.parse(event.data) as Partial<RoomView>
          if (!view.me || !view.players || !view.hand) return
          const snapshot: RoomView = {
            me: view.me,
            players: view.players.map(({ id, on }) => ({ id, on })),
            hand: {
              no: view.hand.no,
              n: view.hand.n,
              street: view.hand.street,
              seats: view.hand.seats.map(({ id, down }) => ({ id, down }))
            }
          }
          probe.latest = snapshot
          hasRoom = true
          const outage = probe.outage
          if (outage?.closed != null && outage.received === null) {
            outage.received = performance.now()
            outage.after = snapshot
          }
        })
        this.addEventListener('close', () => {
          const outage = probe.outage
          if (hasRoom && outage && outage.closed === null) {
            outage.closed = performance.now()
            outage.before = probe.latest
          }
        })
      }
    }
  })
}

export async function beginReplacement(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as WatchedWindow).replacementProbe.latest?.hand
            .street
      )
    )
    .toBe(1)
  await page.evaluate(() => {
    const probe = (window as unknown as WatchedWindow).replacementProbe
    const outage: Replacement = {
      before: null,
      after: null,
      closed: null,
      received: null,
      lost: [],
      away: []
    }
    probe.outage = outage
    const app = document.getElementById('app')!
    const loss = /연결이 끊겼어요|Connection lost/
    const absence = /자리에 없어요|Away/
    let lost = false
    let away = false
    new MutationObserver(() => {
      const text = app.innerText
      const now = performance.now()
      const isLost = loss.test(text)
      const isAway = absence.test(text)
      if (isLost && !lost) outage.lost.push(now)
      if (isAway && !away) outage.away.push(now)
      lost = isLost
      away = isAway
    }).observe(app, { childList: true, characterData: true, subtree: true })
  })
}

export async function replaced(page: Page) {
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            (window as unknown as WatchedWindow).replacementProbe.outage
              ?.received != null
        ),
      { timeout: 15_000 }
    )
    .toBe(true)
}

export async function replacementState(page: Page) {
  return page.evaluate(
    () => (window as unknown as WatchedWindow).replacementProbe
  )
}

export function replacementTiming({ outage }: Probe) {
  if (outage?.closed == null || outage.received == null) return null
  const { closed, received, lost, away } = outage
  return {
    gap: received - closed,
    lost: lost.map(t => t - closed),
    away: away.map(t => t - closed)
  }
}

function checkReplacement({ outage, latest }: Probe) {
  expect(outage).not.toBeNull()
  const { before, after, closed, received, lost } = outage!
  expect(before).not.toBeNull()
  expect(after).not.toBeNull()
  expect(closed).not.toBeNull()
  expect(received).not.toBeNull()
  const gap = received! - closed!
  expect(gap).toBeGreaterThanOrEqual(0)
  if (gap < 2000) expect(lost).toEqual([])
  for (const notice of lost) {
    expect(notice - closed!).toBeGreaterThanOrEqual(2000)
    expect(notice).toBeLessThanOrEqual(received!)
  }
  expect(after!.me).toBe(before!.me)
  expect(after!.hand.no).toBe(before!.hand.no)
  expect(after!.hand.street).toBe(before!.hand.street)
  expect(after!.hand.n).toBeGreaterThanOrEqual(before!.hand.n)
  expect(after!.players.map(p => p.id)).toEqual(before!.players.map(p => p.id))
  expect(after!.hand.seats).toEqual(before!.hand.seats)
  const own = after!.hand.seats.find(s => s.id === after!.me)
  const other = after!.hand.seats.find(s => s.id !== after!.me)
  expect(own?.down).toHaveLength(2)
  expect(own?.down?.every(card => typeof card === 'number')).toBe(true)
  expect(other?.down).toBeNull()
  expect(latest?.hand.no).toBe(before!.hand.no)
  expect(latest?.players.every(p => p.on)).toBe(true)
}

export function checkReplacements(states: Probe[]) {
  for (const state of states) checkReplacement(state)
  const timing = states.map(replacementTiming)
  if (timing.every(t => t && t.gap < 2000))
    for (const result of timing) expect(result!.away).toEqual([])
}
