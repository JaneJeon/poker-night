import { afterEach, expect, test, vi } from 'vitest'
import { Hub, type Connection } from '../src/hub.ts'
import { Memory } from '../src/store.ts'
import { Room } from '../src/room.ts'

const HOUR = 3600_000
const START = Date.UTC(2026, 0, 1)

function playedRoom() {
  const room = new Room(undefined, START)
  room.heard = { 'ann 1': START, 'ben 1': START }
  room.take('ann', { t: 'sit', name: 'Ann' })
  room.take('ben', { t: 'sit', name: 'Ben' })
  room.take('ann', { t: 'deal', v: room.t.v })
  return room
}

test('seal.after-one-hour-empty', () => {
  const room = playedRoom()
  room.now = START + HOUR - 1
  expect(room.isAbandoned()).toBe(false)
  room.now += 1
  expect(room.isAbandoned()).toBe(true)
})

test('a seated player’s latest presence delays sealing', () => {
  const room = playedRoom()
  room.heard['ben 1'] = START + HOUR
  room.now = START + HOUR + 1
  expect(room.isAbandoned()).toBe(false)
  room.now = START + 2 * HOUR
  expect(room.isAbandoned()).toBe(true)
})

afterEach(() => vi.useRealTimers())

async function waitingRoom(token: string) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(START)
  const room = playedRoom()
  const store = new Memory()
  await store.save('room', 0, room.text())
  await store.hear('room', 'ann 1')
  await store.hear('room', 'ben 1')
  const hub = new Hub(store)
  type Reply = { sealed?: unknown; no?: string }
  const views: Reply[] = []
  const connection: Connection = {
    room: 'room',
    token,
    name: '2',
    send(text) {
      views.push(JSON.parse(text) as Reply)
    },
    close() {}
  }
  await hub.enter(connection)
  vi.setSystemTime(START + HOUR)
  return { room, hub, connection, views }
}

test.each(['sit', 'claim'])(
  'a waiting door cannot %s after the deadline',
  async t => {
    const { hub, room, connection, views } = await waitingRoom('visitor')
    expect((await hub.look('room'))!.isOver()).toBe(true)
    const message = { t, name: 'Visitor', id: room.playerOf.ann }
    await hub.receive(connection, JSON.stringify(message))
    expect((await hub.look('room'))!.sealed).toHaveLength(2)
    expect(views.some(view => view.sealed)).toBe(true)
    expect(views.some(view => view.no === 'sealed')).toBe(true)
  }
)

test.each(['hi', 'exit'])(
  'a silent seated connection cannot reopen a room by %s',
  async event => {
    const { hub, connection } = await waitingRoom('ann')
    if (event === 'hi') await hub.receive(connection, '{"t":"hi"}')
    else await hub.exit(connection)
    expect((await hub.look('room'))!.sealed).toHaveLength(2)
  }
)

test('a silent seated connection cannot show a gesture after the deadline', async () => {
  const { hub, connection } = await waitingRoom('ann')
  const pass = vi.spyOn(hub, 'pass')
  await hub.receive(connection, '{"t":"hold","x":[0,0,1]}')
  expect((await hub.look('room'))!.sealed).toHaveLength(2)
  expect(pass).not.toHaveBeenCalled()
  await hub.receive(connection, '{"t":"look","i":[0]}')
  expect(pass).not.toHaveBeenCalled()
})
