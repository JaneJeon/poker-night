// A room on the server: its door, the table where other people sit too, and how it ended.
import { NONE, type Chips } from '../../engine.ts'
import type { HandSaid, Said } from '../things/said.ts'
import { openLine } from './line.ts'
import type { Exchange, Hears, Say, Talk } from './talk.ts'

/** The room as the server tells it to one browser. */
interface OpenRoom extends Said {
  v: number
  /** The place you had until another browser took it. */
  was: string | null
  /** What you asked for last, as far as the server has got. */
  got: string | null
  /** The people the hand waits for in vain, and in how many milliseconds the others may go on without them. */
  skipIn: Record<string, number>
  /** You hold cards that would be folded if you left. */
  needed: boolean
}
interface SealedRoom {
  sealed: { name: string; net: number }[]
}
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

interface FromServer {
  held?: { id: string; x: Chips; no: number; n: number }
  look?: { id: string; i: number[]; no: number }
  go?: string
  no?: Refusal
}
interface Asked {
  message: Message
  answered: (refusal?: Refusal) => void
  late: ReturnType<typeof setTimeout>
}
type Message = { t: string; i: string } & Record<string, unknown>

export function enterRoom(address: string, hears: HearsOfRoom): Room {
  let newest: OpenRoom | null = null
  let asked: Asked | null = null
  let exchange: Exchanging | null = null
  let atTable: Hears | null = null
  let lateTimer: ReturnType<typeof setTimeout> | undefined
  /** Exchanges that were several for the server and one for you. */
  let joined = 0
  /** You have just sat down, and your chips are still in the case. */
  let isNew = false
  let unpacking: ReturnType<typeof setTimeout> | undefined

  const line = openLine(address, {
    lost: hears.lost,
    nowhere() {
      clearTimeout(lateTimer)
      answer('net')
      hears.nowhere()
    },
    heard(raw, isBack) {
      const m = raw as FromServer
      if (m.held) return heardHolding(m.held)
      if (m.look) return heardLooking(m.look)
      if (m.go) return hears.next(m.go)
      if (m.no) return answer(m.no)
      heardRoom(raw as OpenRoom | SealedRoom, isBack)
    }
  })

  // ---- hearing

  const isNow = (
    { no, n }: { no: number; n?: number },
    hand?: HandSaid | null
  ) => hand?.no === no && (n === undefined || hand.n === n)
  function heardHolding({ id, x, no, n }: NonNullable<FromServer['held']>) {
    if (isNow({ no, n }, newest?.hand)) atTable?.lifted(id, x)
  }
  function heardLooking({ id, i, no }: NonNullable<FromServer['look']>) {
    if (isNow({ no }, newest?.hand)) atTable?.looks(id, i)
  }

  function heardRoom(room: OpenRoom | SealedRoom, isBack: boolean) {
    clearTimeout(lateTimer)
    if ('sealed' in room) {
      answer()
      newest = null
      return hears.now({ ...room, is: 'sealed' })
    }
    isNew = !!newest && !newest.me && !!room.me && room.news?.who === room.me
    newest = room
    // Each question has a name of its own, so one that's asked again on the next line isn't done twice.
    if (asked && room.got === asked.message.i) answer()
    else if (asked && isBack) line.send(asked.message)
    if (room.me) tellTable(room)
    tellWhoIsLate(room, performance.now())
  }
  function tellTable(room: OpenRoom) {
    if (exchange && asked) return // it's told as one when all of it is done
    clearTimeout(unpacking)
    const said = exchange ? asOne(room, exchange) : room
    exchange = null
    atTable?.said(withoutJoined(said), !asked)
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

  /** Several exchanges of the rules that you made as one are one for whoever watches. */
  function asOne(room: OpenRoom, { say, news }: Exchanging): OpenRoom {
    const steps = say.by.length
    if (room.news?.who !== room.me || room.news?.n !== news + steps) return room
    joined += steps - 1
    return { ...room, news: { ...room.news, c: say.c, back: say.back } }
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
  function send(words: { t: string } & Record<string, unknown>) {
    answer('net')
    const i = Math.random().toString(36).slice(2)
    const message: Message = { ...words, i }
    return new Promise<Refusal | undefined>(answered => {
      asked = { message, answered, late: setTimeout(() => answer('net'), LONG) }
      line.send(message)
      line.check(2500) // an answer has to come back, or the line is dead and the table says so
    })
  }
  function say(say: Say) {
    const room = newest
    if (!room) return Promise.resolve('net')
    if (say.t !== 'exchange') return send(inWords(say, room))
    const single = (k: number) => {
      return { t: 'swap', k, with: say.with, fromWon: say.fromWon }
    }
    for (const k of say.by.slice(0, -1)) line.send(single(k))
    const answered = send(single(say.by.at(-1)!))
    if (say.by.length > 1) exchange = { say, news: room.news?.n ?? 0 }
    return answered
  }

  return {
    ask: send,
    join(at) {
      atTable = at
      const room = newest
      if (room && isNew) {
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
          line.send(
            gesture.is === 'holding'
              ? { t: 'hold', x: gesture.chips }
              : { t: 'look', i: gesture.spots }
          )
        },
        leave() {
          clearTimeout(unpacking)
          if (atTable === at) atTable = null
        }
      }
    },
    leave(folds) {
      clearTimeout(lateTimer)
      return line.close(folds ? { t: 'leave' } : undefined)
    }
  }
}
interface Exchanging {
  say: Exchange
  /** How many things had happened beside the game before it. */
  news: number
}

/** Your place with nothing on it yet, so that you see your chips come out of the case. */
function beforeYouSat(room: OpenRoom): OpenRoom {
  const players = room.players.map(p =>
    p.id === room.me ? { ...p, has: NONE, chips: 0 } : p
  )
  return { ...room, players, news: { ...room.news!, n: room.news!.n - 1 } }
}

/** How the server knows what can be said at a table. */
function inWords(say: Exclude<Say, Exchange>, { v, hand }: OpenRoom) {
  switch (say.t) {
    case 'deal':
      return { ...say, v }
    case 'pick':
      return { ...say, no: hand?.no }
    case 'start over':
      return { t: 'reset' }
    default:
      return say
  }
}
