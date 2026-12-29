// A room on the server: its door, the table where other people sit too, and how it ended.
// Socket.IO reconnects and retries; the exchange sender keeps the original receipt across those attempts.
import { io, type Socket } from 'socket.io-client'
import type {
  Closed,
  Refusal,
  RoomNow,
  Ticket,
  ToBrowser,
  ToServer
} from '../../wire.ts'
import type { Said } from '../things/said.ts'
import type { Hears, Say, Talk } from './talk.ts'
import { roomExchanges } from './room-exchange.ts'

/** Lines break all the time and are back at once: a phone changes masts, a server is replaced. That's nobody's business unless it lasts. */
const PATIENCE = 2000

export interface HearsInRoom {
  now: (now: RoomNow) => void
  /** Whether the server can't be reached. A gap of a second or two isn't mentioned. */
  lost: (is: boolean) => void
  /** You can't come in at all. */
  closed: (why: Closed) => void
}
export interface Room {
  /** Says something at the door or around the table. The answer is why it doesn't count, or null if it does. */
  say: (say: Say) => Promise<Refusal>
  /** The table in it, once you have a place there. */
  table: (hears: Hears) => Talk
  /** The link of the room where people go on after this one. */
  playAgain: () => Promise<string>
  leave: () => void
}

/** `server` is somewhere else only in tests. */
export function enterRoom(
  ticket: Ticket,
  hears: HearsInRoom,
  server = location.origin
): Room {
  const socket: Socket<ToBrowser<Said>, ToServer> = io(server, {
    auth: ticket,
    // The second way to connect, for networks that block this one, needs all requests of one person to reach the same server (#18).
    transports: ['websocket'],
    ackTimeout: 5000,
    retries: 5,
    reconnectionDelay: 300,
    reconnectionDelayMax: 3000
  })
  let said: Said | null = null
  let atTable: Hears | null = null
  let patience: ReturnType<typeof setTimeout> | undefined

  const wait = () => {
    patience ??= setTimeout(hears.lost, PATIENCE, true)
  }
  const isBack = () => {
    clearTimeout(patience)
    patience = undefined
    hears.lost(false)
  }
  const send = (say: Say, i: string) =>
    new Promise<Refusal>(answered => {
      const answer = (lost: Error | null, refused: Refusal) =>
        answered(lost ? 'lost' : refused)
      // With `retries`, socket.io puts an error in front of every answer. Its types only know that for `timeout()`.
      const message = { ...say, i }
      // Returning a place requires a fresh deliberate attempt. A lost reply
      // must not enqueue an eviction that can arrive after the hand ends.
      if (say.t === 'remove' || say.t === 'notme') {
        if (!socket.connected) return answered('lost')
        // Free uses the view that displayed the choice, not a newer view
        // that may be waiting in the animation queue.
        const roomRevision =
          'roomRevision' in say ? say.roomRevision : said?.roomRevision
        const from = 'from' in say ? say.from : said?.me
        const awaySince =
          say.t === 'remove'
            ? 'awaySince' in say
              ? say.awaySince
              : said?.returnAway?.[say.id]
            : undefined
        const awayObservedAt =
          say.t === 'remove'
            ? 'awayObservedAt' in say
              ? say.awayObservedAt
              : said?.returnObservedAt
            : undefined
        if (
          !Number.isSafeInteger(roomRevision) ||
          !from ||
          (say.t === 'remove' &&
            (!Number.isSafeInteger(awaySince) ||
              !Number.isSafeInteger(awayObservedAt)))
        )
          return answered('returnrefresh')
        const proof =
          say.t === 'remove'
            ? {
                ...say,
                i: message.i,
                roomRevision,
                from,
                awaySince,
                awayObservedAt
              }
            : { ...say, i: message.i, roomRevision, from }
        socket.volatile.timeout(5000).emit('say', proof, answer as never)
        return
      }
      socket.emit('say', message, answer as never)
    })

  const say = (say: Say) => send(say, crypto.randomUUID())
  const exchange = roomExchanges(
    socket,
    () => said,
    () => atTable
  )

  wait()
  socket.on('connect', isBack)
  socket.on('disconnect', () => {
    exchange.disconnected()
    // A throttled ping timeout can queue even a volatile packet. A seat
    // return chosen before this disconnect must never drain after it.
    socket.sendBuffer = socket.sendBuffer.filter(packet => {
      const data = packet.data as [string, { t?: string }] | undefined
      return (
        data?.[0] !== 'say' || !['remove', 'notme'].includes(data[1]?.t ?? '')
      )
    })
    said = null
    atTable?.forgetGlimpses?.()
    wait()
  })
  socket.on('connect_error', e => {
    if (!socket.active) hears.closed(e.message as Closed)
  })
  socket.on('room', now => {
    if (now.is !== 'table' && said) {
      said = null
    }
    hears.now(now)
  })
  socket.on('said', now => {
    const previous = said
    said = now
    atTable?.said(now)
    exchange.heard(previous, now)
  })
  socket.on('glimpse', (who, glimpse) => atTable?.glimpse(who, glimpse))

  return {
    say,
    table(hears) {
      atTable = hears
      if (said) hears.said(said)
      exchange.attached()
      return {
        say(something) {
          if (something.t === 'exchange') {
            exchange.say(something, hears)
            return
          }
          void say(something).then(refused => {
            if (refused) hears.refused(refused, something)
            else hears.accepted?.(something)
          })
        },
        show: glimpse => void socket.volatile.emit('show', glimpse),
        leave() {
          if (atTable === hears) atTable = null
        }
      }
    },
    playAgain: () =>
      new Promise((found, failed) => {
        const answer = (lost: Error | null, key: string) =>
          lost ? failed(lost) : found(key)
        socket.emit('next', answer as never)
      }),
    leave() {
      clearTimeout(patience)
      socket.off().disconnect()
    }
  }
}
