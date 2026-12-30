// Exercise the room client through the real websocket, Hub, and Room.
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { afterEach, expect, vi } from 'vitest'
import { WebSocketServer } from 'ws'
import { Hub, type Connection } from '../../src/hub.ts'
import { Memory } from '../../src/store.ts'
import { enterRoom, type RoomNow } from '../../src/app/talk/room.ts'
import type { Hears } from '../../src/app/talk/talk.ts'
import type { Said } from '../../src/app/things/said.ts'

type Request = { t: string; i?: string; k?: number }
type Cut = { token: string; t: string; when: 'before' | 'after' }

export const KEY = 'disposable-room'
export const TIME = { timeout: 6000 }
export const stops: Array<() => void | Promise<void>> = []

afterEach(async () => {
  for (const stop of stops.reverse()) await stop()
  stops.length = 0
  vi.unstubAllGlobals()
})

export async function room() {
  const page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal(
    'document',
    Object.assign(new EventTarget(), {
      hidden: false,
      visibilityState: 'visible'
    })
  )
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page))
  vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page))

  const hub = new Hub(new Memory(), {
    links: { idOf: key => key, keyAfter: key => key + '-next' }
  })
  await hub.make(KEY)
  const sockets = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  await once(sockets, 'listening')
  const address = sockets.address()
  if (!address || typeof address === 'string') throw new Error('no port')
  const origin = `ws://127.0.0.1:${address.port}`
  const at = (key: string, token: string) => `${origin}/ws/${key}?me=${token}`
  const frames: Array<{ token: string; message: Request; order: number }> = []
  const replies: Array<{ token: string; text: string; order: number }> = []
  let order = 0
  const broken: string[] = []
  let cutting: Cut | undefined
  let pausedToken: string | undefined
  const waiting: Array<() => void> = []

  sockets.on('connection', (socket, request) => {
    const url = new URL(request.url!, origin)
    const token = url.searchParams.get('me')!
    const key = url.pathname.split('/').at(-1)!
    let loseAnswer: Request | undefined
    let entered = false
    const connection: Connection = {
      room: key,
      key,
      token,
      name: randomUUID(),
      send(text) {
        replies.push({ token, text, order: order++ })
        const { got, go } = JSON.parse(text) as { got?: string; go?: string }
        if (
          loseAnswer &&
          (got === loseAnswer.i || (loseAnswer.t === 'again' && go))
        ) {
          loseAnswer = undefined
          broken.push(token)
          socket.terminate()
        } else if (socket.readyState === socket.OPEN) socket.send(text)
      },
      close: (code, why) => socket.close(code, why)
    }
    const enter = () => {
      if (socket.readyState !== socket.OPEN) return
      entered = true
      void hub.enter(connection)
    }
    if (pausedToken === token) waiting.push(enter)
    else enter()
    socket.on('message', raw => {
      const text = (
        Array.isArray(raw)
          ? Buffer.concat(raw)
          : Buffer.from(raw as ArrayBuffer)
      ).toString()
      const message = JSON.parse(text) as Request
      frames.push({ token, message, order: order++ })
      if (cutting?.token === token && cutting.t === message.t) {
        const { when } = cutting
        cutting = undefined
        if (when === 'before') {
          broken.push(token)
          return socket.terminate()
        }
        loseAnswer = message
      }
      void hub.receive(connection, text)
    })
    socket.on('close', () => {
      if (entered) void hub.exit(connection)
    })
  })
  stops.push(async () => {
    for (const socket of sockets.clients) socket.terminate()
    await new Promise<void>((done, fail) =>
      sockets.close(error => (error ? fail(error) : done()))
    )
  })

  function phone(key = KEY, token = randomUUID().replaceAll('-', '')) {
    const views: RoomNow[] = []
    const tables: Array<{ said: Said; isAnswer?: boolean; looking?: boolean }> =
      []
    const refused = vi.fn<Hears['refused']>()
    const lifted = vi.fn<Hears['lifted']>()
    const looks = vi.fn<Hears['looks']>()
    const lost = vi.fn<(is: boolean) => void>()
    const missing = vi.fn()
    const go = vi.fn<(key: string) => void>()
    const room = enterRoom(at(key, token), {
      now: view => views.push(view),
      lost,
      nowhere: missing,
      next: go
    })
    const talk = room.join({
      said: (said, isAnswer, looking) =>
        tables.push({ said, isAnswer, looking }),
      refused,
      lifted,
      looks
    })
    stops.push(() => room.leave())
    return {
      room,
      talk,
      token,
      tables,
      refused,
      lifted,
      looks,
      lost,
      missing,
      go,
      get view() {
        return views.at(-1)
      },
      get table() {
        return tables.at(-1)?.said
      },
      get me() {
        const now = views.at(-1)
        return now?.is === 'open' ? now.me : null
      }
    }
  }

  return {
    hub,
    at,
    phone,
    frames,
    replies,
    broken,
    cut: (token: string, t: string, when: Cut['when']) => {
      cutting = { token, t, when }
    },
    pause: (token: string) => {
      pausedToken = token
    },
    resume: () => {
      pausedToken = undefined
      waiting.splice(0).forEach(enter => enter())
    }
  }
}

type Phone = ReturnType<Awaited<ReturnType<typeof room>>['phone']>

async function sit(phone: Phone, name: string) {
  await vi.waitFor(() => expect(phone.view?.is).toBe('open'), TIME)
  expect(await phone.room.ask({ t: 'sit', name })).toBeUndefined()
  await vi.waitFor(() => expect(phone.table?.me).toBeTruthy(), TIME)
}

export async function pair() {
  const table = await room()
  const ann = table.phone()
  await sit(ann, 'Ann')
  const ben = table.phone()
  await sit(ben, 'Ben')
  await vi.waitFor(() => expect(ann.table?.deal).toBe(true), TIME)
  return { ...table, ann, ben }
}

export function ownCards(phone: Phone) {
  return phone.table!.hand!.seats.find(seat => seat.id === phone.me)!.down!
}

export function ownChips(phone: Phone) {
  return phone.table!.players.find(player => player.id === phone.me)!.has
}

export async function deal(ann: Phone, ben: Phone) {
  const before = ann.table!.hand?.no
  ann.talk.say({ t: 'deal' })
  await vi.waitFor(() => {
    for (const phone of [ann, ben]) {
      expect(phone.table!.hand?.no).toBeDefined()
      expect(phone.table!.hand?.no).not.toBe(before)
    }
  }, TIME)
}
