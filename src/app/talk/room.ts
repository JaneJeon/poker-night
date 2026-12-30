// A room on the server: its door, the table where other people sit too, and how it ended.
import { NONE, plus, type Chips } from '../../engine.ts'
import {
  validHold,
  type OpenRoomView,
  type RoomView,
  type Reply,
  type Request,
  type Glance
} from '../../protocol.ts'
import { openLine } from './line.ts'
import type { Exchange, Hears, Say, Talk } from './talk.ts'

/** The room as the server tells it to one browser. */
type OpenRoom = OpenRoomView
type SealedRoom = Extract<RoomView, { sealed: { name: string; net: number }[] }>
export type RoomNow =
  | (SealedRoom & { is: 'sealed' })
  | (OpenRoom & {
      is: 'open'
      /** Somebody who isn't here, and whom the others needn't wait for any longer. */
      late: string | null
    })
export type OpenNow = Extract<RoomNow, { is: 'open' }>

/** Why what you asked for didn't happen: a word of the server's, or 'net' when there was no answer. */
export type Refusal = string

export type Ask =
  | { t: 'sit'; name: string }
  | { t: 'claim'; id: string }
  | { t: 'notme' }
  | { t: 'skip'; id: string; no: number; n: number }
  | { t: 'remove'; id: string }
  | { t: 'again' }

export interface HearsOfRoom {
  now: (now: RoomNow) => void
  /** Whether the server can't be reached. A gap of a second or two isn't mentioned. */
  lost: (is: boolean) => void
  /** There is no such room, or not any more. */
  nowhere: () => void
  /** You asked to play again, and this is where. */
  next: (key: string) => void
}
export interface Room {
  /** The promise is kept when it has been answered, with the reason if it was refused. */
  ask: (ask: Ask) => Promise<Refusal | undefined>
  /** The table, for whoever sits at it. */
  join: (hears: Hears) => Talk
  /** Gone for good. Your cards stay where they are, unless you fold them. */
  leave: (folds?: boolean) => Promise<void>
}

/** After this long without an answer, what was asked for is off. Said once more by itself later, it might be done twice. */
const LONG = 8000

type Message = Request & { i: string }
interface Asked {
  message: Message
  remaining: Request[]
  was: string | null
  answered: (refusal?: Refusal) => void
  late?: ReturnType<typeof setTimeout>
}
const named = (request: Request): Message => ({
  ...request,
  i: crypto.randomUUID()
})

export function enterRoom(address: string, hears: HearsOfRoom): Room {
  let newest: OpenRoom | null = null
  let asked: Asked | null = null
  let exchange: Exchanging | null = null
  let atTable: Hears | null = null
  let lateTimer: ReturnType<typeof setTimeout> | undefined
  /** Exchanges that were several for the server and one for you. */
  let joined = 0
  let snapNext = false
  let needsSnapshot = true
  /** You have just sat down, and your chips are still in the case. */
  let isNew = false
  let unpacking: ReturnType<typeof setTimeout> | undefined

  const line = openLine(address, {
    lost(lost) {
      if (lost) hears.lost(true)
    },
    nowhere() {
      clearTimeout(lateTimer)
      answer('net')
      hears.nowhere()
    },
    heard(raw, isBack) {
      if (isBack) needsSnapshot = true
      const m = raw as Reply
      if ('held' in m) {
        if (!needsSnapshot && validHold(newest, m.held))
          atTable?.lifted(m.held.id, m.held.x)
        return
      }
      if ('look' in m) {
        if (!needsSnapshot) heardLooking(m.look)
        return
      }
      if ('go' in m) {
        answer()
        void line.close()
        return hears.next(m.go)
      }
      if ('no' in m) return answer(m.no)
      if ('hi' in m) return
      const first = needsSnapshot
      needsSnapshot = false
      if (first) hears.lost(false)
      heardRoom(m, first)
    }
  })

  // ---- hearing

  function heardLooking({
    id,
    i,
    no,
    n
  }: Extract<Reply, { look: object }>['look']) {
    const hand = newest?.hand
    if (hand?.no === no && hand.n === n && !hand.over) atTable?.looks(id, i)
  }

  function heardRoom(room: RoomView, isBack: boolean) {
    clearTimeout(lateTimer)
    if (isBack) snapNext = true
    if (!('got' in room)) {
      if (asked?.message.t === 'again') {
        if (isBack) line.send(asked.message)
      } else answer(asked?.message.t === 'reset' ? undefined : 'sealed')
      newest = null
      return hears.now({ ...room, is: 'sealed' })
    }
    isNew = !!newest && !newest.me && !!room.me && room.news?.who === room.me
    newest = room
    if (asked && room.got === asked.message.i) acknowledge(room)
    else if (asked && isBack) {
      // The server remembers only the last ID for each token. If another tab
      // advanced it, replaying our old request could count it twice.
      if (room.got === asked.was) line.send(asked.message)
      else answer('net')
    }
    if (room.me) tellTable(room)
    tellWhoIsLate(room, performance.now())
  }
  function tellTable(room: OpenRoom) {
    if (exchange && asked) return
    clearTimeout(unpacking)
    const said = exchange ? asOne(room, exchange) : room
    exchange = null
    const looking = !snapNext
    snapNext = false
    atTable?.said(withoutJoined(said), !asked, looking)
  }
  function tellWhoIsLate(room: OpenRoom, heardAt: number) {
    const passed = performance.now() - heardAt
    const people = Object.entries(room.skipIn)
    const late = people.find(([, ms]) => ms <= passed)?.[0] ?? null
    hears.now({ ...room, is: 'open', late })
    const next = Math.min(...people.map(([, ms]) => ms - passed))
    if (!late && next < Infinity)
      lateTimer = setTimeout(() => tellWhoIsLate(room, heardAt), next + 20)
  }

  /** Use the chips the server actually returned for each acknowledged swap. */
  function asOne(room: OpenRoom, trade: Exchanging): OpenRoom {
    if (
      !trade.canJoin ||
      trade.steps < 2 ||
      room.news?.n !== trade.news + trade.steps
    )
      return room
    const net = plus(trade.gave, trade.got, -1)
    const c = net.map(n => Math.max(0, n)) as Chips
    const back = net.map(n => Math.max(0, -n)) as Chips
    joined += trade.steps - 1
    return { ...room, news: { ...room.news, c, back } }
  }
  const withoutJoined = (room: OpenRoom): OpenRoom =>
    room.news && joined
      ? { ...room, news: { ...room.news, n: room.news.n - joined } }
      : room

  // ---- asking

  function answer(refusal?: Refusal) {
    if (!asked) return
    const { answered, late } = asked
    clearTimeout(late)
    asked = null
    if (refusal) exchange = null
    answered(refusal)
  }

  function acknowledge(room: OpenRoom) {
    if (!asked) return
    if (exchange) {
      const news = room.news
      exchange.steps++
      if (
        news?.k === 'swap' &&
        news.who === room.me &&
        news.n === exchange.news + exchange.steps &&
        news.c &&
        news.back
      ) {
        exchange.gave = plus(exchange.gave, news.c)
        exchange.got = plus(exchange.got, news.back)
      } else exchange.canJoin = false
    }
    const [next, ...remaining] = asked.remaining
    if (!next) return answer()
    asked.message = named(next)
    asked.remaining = remaining
    asked.was = room.got
    sendPending()
  }

  function sendPending() {
    if (!asked) return
    clearTimeout(asked.late)
    asked.late = setTimeout(() => {
      answer('net')
      if (newest?.me) {
        snapNext = true
        tellTable(newest)
      }
    }, LONG)
    line.send(asked.message)
    line.check(2500)
  }

  function sendAll(requests: Request[]) {
    const [first, ...remaining] = requests
    if (!first || asked) return Promise.resolve('net')
    return new Promise<Refusal | undefined>(answered => {
      asked = {
        message: named(first),
        remaining,
        was: newest?.got ?? null,
        answered
      }
      sendPending()
    })
  }
  const send = (request: Request) => sendAll([request])

  function say(say: Say) {
    const room = newest
    if (!room || asked) return Promise.resolve('net')
    if (say.t !== 'exchange') {
      const request = inWords(say, room)
      return request ? send(request) : Promise.resolve('late')
    }
    if (say.by.length > 1)
      exchange = {
        news: room.news?.n ?? 0,
        steps: 0,
        gave: NONE,
        got: NONE,
        canJoin: true
      }
    return sendAll(
      say.by.map(k => ({ t: 'swap', k, with: say.with, fromWon: say.fromWon }))
    )
  }

  return {
    ask: send,
    join(at) {
      atTable = at
      const room = newest
      if (room && isNew) {
        snapNext = false
        at.said(beforeYouSat(room))
        unpacking = setTimeout(() => tellTable(room), 50) // it's on the screen by then
      } else if (room) tellTable(room)
      isNew = false
      return {
        say(words) {
          void say(words).then(refusal => {
            if (!refusal) return
            const isLost = refusal === 'net'
            at.refused(isLost ? { why: 'no connection' } : undefined)
          })
        },
        show(gesture) {
          const glance: Glance =
            gesture.is === 'holding'
              ? { t: 'hold', x: gesture.chips }
              : { t: 'look', i: gesture.spots }
          line.send(glance)
        },
        leave() {
          clearTimeout(unpacking)
          if (atTable === at) atTable = null
        }
      }
    },
    leave(folds) {
      clearTimeout(lateTimer)
      answer('net')
      return line.close(folds ? { t: 'leave' } : undefined)
    }
  }
}
interface Exchanging {
  news: number
  steps: number
  gave: Chips
  got: Chips
  canJoin: boolean
}

/** Your place with nothing on it yet, so that you see your chips come out of the case. */
function beforeYouSat(room: OpenRoom): OpenRoom {
  const players = room.players.map(p =>
    p.id === room.me ? { ...p, has: NONE, chips: 0 } : p
  )
  return { ...room, players, news: { ...room.news!, n: room.news!.n - 1 } }
}

/** How the server knows what can be said at a table. */
function inWords(
  say: Exclude<Say, Exchange>,
  { v, hand }: OpenRoom
): Request | undefined {
  switch (say.t) {
    case 'deal':
      return { t: 'deal', v: say.v ?? v }
    case 'pick': {
      const no = say.no ?? hand?.no
      return no === undefined ? undefined : { t: 'pick', no, cards: say.cards }
    }
    case 'start over':
      return { t: 'reset' }
    default:
      return say
  }
}
