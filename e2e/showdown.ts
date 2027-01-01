import { expect, type Page, type WebSocketRoute } from '@playwright/test'
import * as E from '../src/engine.ts'
import { Room, type Message } from '../src/room.ts'

const people = ['me', '~0', '~1', '~2']
// In #187, Bot 2 has 8♠ 7♥ 7♦ 3♥ open and 7♣ hidden.
// The last decision is your call, with a second five still hidden.
const rows = [
  { up: [12, 3, 29, 2], down: [14, 40, 25] },
  { up: [8, 16, 32, 36], down: [48, 28, 4] },
  { up: [27, 21, 22, 5], down: [20, 43, 34] },
  { up: [47, 46, 51, 10], down: [18, 31, 38] }
]
const current = (t: E.Table) => t.hand!.seats[t.hand!.turn].id
const act = (t: E.Table, move: E.Move) => E.act(t, current(t), move)
const checkRound = (t: E.Table) => {
  while (!t.hand!.due) act(t, { k: 'check' })
}

function setNextCards(t: E.Table, round: number) {
  const h = t.hand!
  const leader = h.seats.reduce(
    (best, s, i) =>
      E.rank(s.up).score > E.rank(h.seats[best].up).score ? i : best,
    0
  )
  const order = people.map((_, i) => (leader + i) % people.length)
  const cards = order.map(i =>
    round === 3 ? rows[i].down[2] : rows[i].up[round + 1]
  )
  h.deck = [...h.deck.filter(c => !cards.includes(c)), ...cards.reverse()]
}

export function beforeEnd(allIn = false) {
  const t = E.newTable()
  people.forEach((id, i) => E.sit(t, id, i ? `~${i}` : '~me'))
  E.deal(t, n => n - 1, 0, 'me')
  const h = t.hand!
  h.seats.forEach((seat, i) => {
    seat.down = [...rows[i].up.slice(0, 2), ...rows[i].down.slice(0, 2)]
    E.pick(t, seat.id, rows[i].up.slice(0, 2))
  })
  const taken = h.seats.flatMap(s => [...s.down, ...s.up])
  h.deck = Array.from({ length: 52 }, (_, i) => i).filter(
    c => !taken.includes(c)
  )
  setNextCards(t, 1)
  E.nextCard(t)
  checkRound(t)
  setNextCards(t, 2)
  E.nextCard(t)
  if (allIn) {
    act(t, { k: 'raise', to: E.options(t, current(t))!.max })
    while (!h.due) act(t, { k: 'call' })
    expect(h.faceUp).toBe(true)
    setNextCards(t, 3)
  } else {
    checkRound(t)
    setNextCards(t, 3)
    E.nextCard(t)
    expect(current(t)).toBe('~2')
    act(t, { k: 'check' })
    act(t, { k: 'check' })
    act(t, { k: 'fold' })
    act(t, { k: 'raise', to: 2 })
    act(t, { k: 'fold' })
    expect(current(t)).toBe('me')
  }
  return t
}

export function beforeAllInCall() {
  const t = E.newTable()
  for (const id of ['me', '~0']) E.sit(t, id, id)
  E.deal(t, n => n - 1, 0, 'me')
  for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  E.nextCard(t)
  checkRound(t)
  E.nextCard(t)
  if (current(t) === 'me') act(t, { k: 'check' })
  act(t, { k: 'raise', to: E.options(t, current(t))!.max })
  expect(current(t)).toBe('me')
  expect(!!t.hand!.faceUp).toBe(false)
  return t
}

export async function openShowdownSolo(page: Page, table: E.Table) {
  await page.addInitScript(
    text => localStorage.setItem('solo', text),
    JSON.stringify({ table, wants: null })
  )
  await page.goto('/solo?lang=en')
}

export function showdownRoom(
  table: E.Table,
  delayView?: (who: string, type: string) => number
) {
  const room = new Room()
  room.t = table
  const sockets = new Map<string, WebSocketRoute>()
  const messages: { who: string; type: string }[] = []
  for (const { id } of table.players) {
    room.playerOf[id] = id
    room.heard[`${id} connection`] = room.now
  }
  function broadcast(type = '') {
    for (const [who, socket] of sockets) {
      const view = JSON.stringify(room.view(who))
      const delay = delayView?.(who, type) ?? 0
      if (delay) setTimeout(() => socket.send(view), delay)
      else socket.send(view)
    }
  }
  function take(id: string, message: Message) {
    const type = String(message.t)
    messages.push({ who: id, type })
    const changed = room.take(id, message)
    if (changed) broadcast(type)
    return changed
  }
  async function open(page: Page, id = 'me') {
    await page.routeWebSocket(/\/ws\//, ws => {
      sockets.set(id, ws)
      ws.onMessage(text => {
        const message = JSON.parse(String(text)) as Message
        if (message.t === 'hi') ws.send('{"hi":1}')
        else if (message.t !== 'hold' && message.t !== 'look') take(id, message)
      })
      ws.send(JSON.stringify(room.view(id)))
    })
    await page.goto('/t/dev?lang=en')
  }
  return { room, open, messages, take, broadcast }
}
