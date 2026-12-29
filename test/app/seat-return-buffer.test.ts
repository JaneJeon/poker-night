import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { Socket as ClientSocket } from 'socket.io-client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import {
  enterRoom,
  type HearsInRoom,
  type Room
} from '../../src/app/talk/room.ts'
import type { Hears } from '../../src/app/talk/talk.ts'
import type { Said } from '../../src/app/things/said.ts'
import type { ToBrowser, ToServer } from '../../src/wire.ts'

type Table = Server<ToServer, ToBrowser<unknown>>
let server: Table
let room: Room | undefined
let port = 0
const heard: HearsInRoom = { now: vi.fn(), lost: vi.fn(), closed: vi.fn() }
const atTable: Hears = { said: vi.fn(), refused: vi.fn(), glimpse: vi.fn() }
const serve = async (setUp: (server: Table) => void) => {
  const http = createServer()
  server = new Server(http, { transports: ['websocket'] })
  setUp(server)
  await new Promise<void>(resolve => http.listen(0, '127.0.0.1', resolve))
  const address = http.address() as { address: string; port: number }
  expect(address.address).toBe('127.0.0.1')
  port = address.port
}
const enter = () => {
  room = enterRoom(
    { room: 'link', me: 'secret' },
    heard,
    `http://127.0.0.1:${port}`
  )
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
  vi.clearAllMocks()
})
afterEach(async () => {
  room?.leave()
  await server.close()
})

test.each([{ t: 'remove', id: 'D' }, { t: 'notme' }] as const)(
  'an expired ping cannot queue a volatile $t for the next connection',
  async say => {
    let connections = 0
    let expired = false
    let queued = false
    const requests: (Parameters<Room['say']>[0] & { i: string })[] = []
    await serve(s =>
      s.on('connection', socket => {
        socket.emit('said', table(++connections))
        socket.on('say', (request, answer) => {
          requests.push(request)
          answer(null)
        })
      })
    )
    const client = enter()
    client.table(atTable)
    await vi.waitFor(() => expect(atTable.said).toHaveBeenCalledWith(table(1)))

    // Keep the original method; the spy calls it with the actual socket receiver.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const emit = ClientSocket.prototype.emit
    const spy = vi
      .spyOn(ClientSocket.prototype, 'emit')
      .mockImplementation(function (
        this: ClientSocket,
        ...args: Parameters<typeof emit>
      ) {
        const message = args[1] as { t?: string } | undefined
        if (!expired && args[0] === 'say' && message?.t === say.t) {
          expect(this.connected).toBe(true)
          expect(this.io.engine.transport.writable).toBe(true)
          // Simulate a delayed browser timer while the actual engine connection
          // has already missed its deadline. Its own emit implementation decides
          // whether the packet is sent or put in sendBuffer.
          const engine = this.io.engine as unknown as {
            _pingTimeoutTime: number
          }
          engine._pingTimeoutTime = Date.now() - 1
          expired = true
          const result = emit.apply(this, args)
          queued = this.sendBuffer.some(packet => {
            const data = packet.data as [string, { t?: string }] | undefined
            return data?.[0] === 'say' && data[1]?.t === say.t
          })
          return result
        }
        return emit.apply(this, args)
      })
    try {
      const refused = client.say(say)
      await vi.waitFor(
        () => expect(atTable.said).toHaveBeenCalledWith(table(2)),
        {
          timeout: 6000
        }
      )
      expect(expired).toBe(true)
      expect(queued).toBe(true)
      expect(await refused).toBe('lost')
      expect(requests).toEqual([])
      expect(await client.say(say)).toBeNull()
      expect(requests).toHaveLength(1)
      expect(requests[0]).toMatchObject({
        ...say,
        roomRevision: 102,
        from: 'A'
      })
    } finally {
      spy.mockRestore()
    }
  }
)
