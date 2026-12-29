// The browser's side of the connection, against a real socket.io server that can be stopped and started again.
import { setTimeout as sleep } from 'node:timers/promises'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  enterRoom,
  type HearsInRoom,
  type Room
} from '../../src/app/talk/room.ts'
import type { Hears } from '../../src/app/talk/talk.ts'
import type { Said } from '../../src/app/things/said.ts'
import type {
  QuotedExchange,
  RoomNow,
  ToBrowser,
  ToServer
} from '../../src/wire.ts'

type Table = Server<ToServer, ToBrowser<unknown>>
const TICKET = { room: 'link', me: 'secret' }
const SWAP = { t: 'swap', k: 0, with: 'pot' } as const

let port = 0
let server: Table
let room: Room | undefined
const heard = {
  now: vi.fn<HearsInRoom['now']>(),
  lost: vi.fn<HearsInRoom['lost']>(),
  closed: vi.fn<HearsInRoom['closed']>()
}
const atTable = {
  said: vi.fn<Hears['said']>(),
  refused: vi.fn<Hears['refused']>(),
  glimpse: vi.fn<Hears['glimpse']>()
}

/** `setUp` says what this server does. Later ones listen on the same port. */
async function serve(setUp: (server: Table) => void) {
  const http = createServer()
  server = new Server(http, { transports: ['websocket'] })
  setUp(server)
  await new Promise<void>(resolve => http.listen(port, '127.0.0.1', resolve))
  const address = http.address() as { address: string; port: number }
  expect(address.address).toBe('127.0.0.1')
  port = address.port
}
const enter = () => {
  room = enterRoom(TICKET, heard, `http://127.0.0.1:${port}`)
  return room
}
const table = (v: number) =>
  ({
    v,
    roomRevision: 100 + v,
    me: 'A',
    returnAway: { D: 1000 + v },
    returnObservedAt: 2000 + v
  }) as unknown as Said

beforeEach(() => {
  port = 0
  vi.clearAllMocks()
})
afterEach(async () => {
  room?.leave()
  await server.close()
})

test('at the door you are told what there is, and why you can’t sit down', async () => {
  const door: RoomNow = { is: 'door', people: [], full: true, was: null }
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('room', door)
      socket.on('say', (_, answer) => answer('full'))
    })
  )
  const { say } = enter()
  expect(await say({ t: 'sit', name: 'Ann' })).toBe('full')
  expect(heard.now).toHaveBeenCalledWith(door)
})

test('whoever comes to the table late hears how it is, and is told what doesn’t count', async () => {
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('said', table(1))
      socket.on('say', (say, answer) =>
        answer(say.t === 'swap' ? null : 'late')
      )
    })
  )
  const { say, table: sitAt } = enter()
  const talk = sitAt(atTable)
  await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(1)))
  await say({ t: 'notme' })
  expect(atTable.said).toHaveBeenCalledWith(table(1))
  talk.say(SWAP)
  talk.say({ t: 'deal', v: 1 })
  await vi.waitFor(() => expect(atTable.refused).toHaveBeenCalled())
  expect(atTable.refused.mock.calls).toEqual([['late', { t: 'deal', v: 1 }]])
})

test('play again leads to the room the server names', async () => {
  await serve(s =>
    s.on('connection', socket => socket.on('next', found => found('next-link')))
  )
  expect(await enter().playAgain()).toBe('next-link')
})

test('the link and the secret aren’t part of any address', async () => {
  const addresses: string[] = []
  const tickets: unknown[] = []
  await serve(s =>
    s.on('connection', ({ request, handshake }) => {
      addresses.push(request.url!)
      tickets.push(handshake.auth)
    })
  )
  enter()
  await vi.waitFor(() => expect(tickets).toEqual([TICKET]))
  expect(addresses.join()).not.toMatch(/link|secret/)
})

test('a room that isn’t there is closed, and nobody keeps knocking', async () => {
  const knocks = vi.fn()
  await serve(s =>
    s.use((_, next) => {
      knocks()
      next(new Error('gone'))
    })
  )
  enter()
  await vi.waitFor(() => expect(heard.closed).toHaveBeenCalledWith('gone'))
  await sleep(1000)
  expect(knocks).toHaveBeenCalledTimes(1)
})

test('what was said when the server stopped is said again to the next one, under the same name', async () => {
  const requests: string[] = []
  let closing: Promise<unknown> | undefined
  await serve(s =>
    s.on('connection', socket =>
      socket.on('say', ({ i }) => {
        requests.push(i)
        closing = server.close() // before it could answer
      })
    )
  )
  const answer = enter().say({ t: 'claim', id: 'seat' })
  await vi.waitFor(() => expect(requests).toHaveLength(1))
  await closing
  await serve(s =>
    s.on('connection', socket =>
      socket.on('say', ({ i }, answer) => {
        requests.push(i)
        answer(null)
      })
    )
  )
  await vi.waitFor(() => expect(requests).toHaveLength(2), 4000)
  expect(requests[1]).toBe(requests[0])
  expect(heard.lost).not.toHaveBeenCalledWith(true)
  expect(await answer).toBe(null)
})

test.each([{ t: 'remove', id: 'D' }, { t: 'notme' }] as const)(
  'a lost $t answer never queues a place return after reconnect',
  async say => {
    const requests: (Parameters<Room['say']>[0] & { i: string })[] = []
    let closing: Promise<void> | undefined
    await serve(s =>
      s.on('connection', socket => {
        socket.emit('said', table(1))
        socket.on('say', request => {
          requests.push(request)
          closing = server.close()
        })
      })
    )
    const client = enter()
    client.table(atTable)
    await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(1)))
    const refused = client.say(say)
    await vi.waitFor(() => expect(requests).toHaveLength(1))
    await closing
    await serve(s =>
      s.on('connection', socket => {
        socket.emit('said', table(2))
        socket.on('say', (request, answer) => {
          requests.push(request)
          answer(null)
        })
      })
    )
    expect(await refused).toBe('lost')
    await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(2)))
    await sleep(600)
    expect(requests).toHaveLength(1)
    expect(requests[0]).toMatchObject({
      ...say,
      roomRevision: 101,
      from: 'A',
      ...(say.t === 'remove' ? { awaySince: 1001, awayObservedAt: 2001 } : {})
    })
    expect(await client.say(say)).toBeNull()
    expect(requests).toHaveLength(2)
    expect(requests[1]).toMatchObject({
      ...say,
      roomRevision: 102,
      from: 'A',
      ...(say.t === 'remove' ? { awaySince: 1002, awayObservedAt: 2002 } : {})
    })
    expect(requests[1].i).not.toBe(requests[0].i)
  }
)

test('without a room revision an updated page still plays but requires refresh for a return', async () => {
  const messages: unknown[] = []
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('said', { v: 3, me: 'A' })
      socket.on('say', (message, answer) => {
        messages.push(message)
        answer(null)
      })
    })
  )
  const client = enter()
  client.table(atTable)
  await vi.waitFor(() => expect(atTable.said).toHaveBeenCalled())
  expect(await client.say({ t: 'remove', id: 'D' })).toBe('returnrefresh')
  expect(await client.say({ t: 'notme' })).toBe('returnrefresh')
  expect(messages).toHaveLength(0)
  expect(await client.say(SWAP)).toBeNull()
  expect(messages).toHaveLength(1)
})

test('a return from the rendered table is not changed to a newer room revision', async () => {
  const sent = vi.fn()
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('said', table(2))
      socket.on('say', (message, answer) => {
        sent(message)
        answer('returnstale')
      })
    })
  )
  const client = enter()
  client.table(atTable)
  await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(2)))
  const request = {
    t: 'remove',
    id: 'D',
    roomRevision: 101,
    from: 'A',
    awaySince: 1001,
    awayObservedAt: 2001
  } as const
  expect(await client.say(request)).toBe('returnstale')
  expect(sent).toHaveBeenCalledWith(expect.objectContaining(request))
})

test('only a gap of more than two seconds is mentioned', async () => {
  await serve(() => {})
  enter()
  await vi.waitFor(() => expect(heard.lost).toHaveBeenLastCalledWith(false))
  await server.close()
  await sleep(1500)
  expect(heard.lost).not.toHaveBeenCalledWith(true)
  await vi.waitFor(() => expect(heard.lost).toHaveBeenLastCalledWith(true))
  await serve(() => {})
  await vi.waitFor(
    () => expect(heard.lost).toHaveBeenLastCalledWith(false),
    5000
  )
})

const QUOTE: QuotedExchange = {
  t: 'exchange',
  from: '0',
  seq: 0,
  with: '1',
  c: [0, 1, 0],
  back: [0, 0, 10],
  no: null
}

test('a late answer during a seat change follows the new table view', async () => {
  const door: RoomNow = { is: 'door', people: [], full: false, was: null }
  const seen = { ...table(1), me: '0', exchangeSeq: 0 }
  const replaced = { ...table(2), me: 'new', exchangeSeq: 0 }
  let showDoor = () => {}
  let showNew = () => {}
  let refuse = () => {}
  const sent = vi.fn()
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('said', seen)
      showDoor = () => {
        socket.emit('room', door)
      }
      showNew = () => {
        socket.emit('said', replaced)
      }
      socket.on('say', (say, answer) => {
        sent(say)
        refuse = () => answer('late')
      })
    })
  )
  const client = enter()
  const old = client.table(atTable)
  await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(seen))
  old.say(QUOTE)
  await vi.waitFor(() => expect(sent).toHaveBeenCalled())
  showDoor()
  await vi.waitFor(() => expect(heard.now).toHaveBeenCalledWith(door))
  old.leave()
  refuse()
  await sleep(40)
  const next = {
    said: vi.fn<Hears['said']>(),
    refused: vi.fn<Hears['refused']>(),
    glimpse: vi.fn<Hears['glimpse']>()
  }
  client.table(next)
  expect(next.refused).not.toHaveBeenCalled()
  showNew()
  await vi.waitFor(() =>
    expect(next.refused).toHaveBeenCalledWith('late', QUOTE)
  )
  expect(next.said).toHaveBeenCalledWith(replaced)
  expect(next.said.mock.invocationCallOrder[0]).toBeLessThan(
    next.refused.mock.invocationCallOrder[0]
  )
})

test('an older server without a sequence cannot receive quoted or primitive exchanges', async () => {
  const sent = vi.fn()
  await serve(s =>
    s.on('connection', socket => {
      socket.emit('said', table(1))
      socket.on('say', (say, answer) => {
        sent(say)
        answer('bad')
      })
    })
  )
  const talk = enter().table(atTable)
  await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(1)))
  talk.say(QUOTE)
  expect(atTable.refused).toHaveBeenCalledWith('bad', QUOTE)
  expect(sent).not.toHaveBeenCalled()
})
