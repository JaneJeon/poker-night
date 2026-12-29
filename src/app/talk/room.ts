// A room on the server: its door, the table where other people sit too, and how it ended. Coming back after a gap, noticing a dead line
// and saying again what wasn't answered is all socket.io's work.
import { io, type Socket } from 'socket.io-client'
import type {
  Closed,
  InRoom,
  Refusal,
  RoomNow,
  Ticket,
  ToBrowser,
  ToServer
} from '../../wire.ts'
import type { Said } from '../things/said.ts'
import type { Hears, Say, Talk } from './talk.ts'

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
  /** Says something at the door or in the corner. The answer is why it doesn't count, or null if it does. */
  say: (say: InRoom) => Promise<Refusal>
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
  let stale: { why: string; say: Extract<Say, { t: 'exchange' }> } | null = null
  let patience: ReturnType<typeof setTimeout> | undefined

  const showStale = () => {
    if (!stale || !atTable || !said) return
    const { why, say } = stale
    stale = null
    atTable.refused(why, say)
  }

  const wait = () => {
    patience ??= setTimeout(hears.lost, PATIENCE, true)
  }
  const isBack = () => {
    clearTimeout(patience)
    patience = undefined
    hears.lost(false)
  }
  const say = (say: Say) =>
    new Promise<Refusal>(answered => {
      const answer = (lost: Error | null, refused: Refusal) =>
        answered(lost ? 'lost' : refused)
      // With `retries`, socket.io puts an error in front of every answer. Its types only know that for `timeout()`.
      socket.emit('say', { ...say, i: crypto.randomUUID() }, answer as never)
    })

  wait()
  socket.on('connect', isBack)
  socket.on('disconnect', () => {
    atTable?.forgetGlimpses?.()
    wait()
  })
  socket.on('connect_error', e => {
    if (!socket.active) hears.closed(e.message as Closed)
  })
  socket.on('room', now => {
    if (now.is !== 'table') said = null
    hears.now(now)
  })
  socket.on('said', now => {
    said = now
    atTable?.said(now)
    showStale()
  })
  socket.on('glimpse', (who, glimpse) => atTable?.glimpse(who, glimpse))

  return {
    say,
    table(hears) {
      atTable = hears
      if (said) hears.said(said)
      showStale()
      return {
        say(something) {
          // Never send a new quote to a server that has not supplied the sequence contract.
          if (something.t === 'exchange' && said?.exchangeSeq === undefined) {
            hears.refused('bad', something)
            return
          }
          void say(something).then(refused => {
            if (
              refused &&
              something.t === 'exchange' &&
              (atTable !== hears || !said)
            ) {
              stale = { why: refused, say: something }
              showStale()
            } else if (refused) hears.refused(refused, something)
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
