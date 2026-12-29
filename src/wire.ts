// What goes over the connection between a browser and a server. Both sides are checked against this.
import type { Chips, Move } from './engine.ts'
import type { ExchangeIntent } from './exchange.ts'
import type { StackSource, StackTake } from './stack-layout.ts'

/** The hand and how many decisions it had seen when you said it, so that a late word can't count for something else. */
export interface When {
  no: number
  n: number
}
/** The owner and accepted exchange count belong to the exact offered mix. */
export type QuotedExchange = { t: 'exchange' } & ExchangeIntent

/** What can be said at any table. */
export type AtTable =
  /** `v` is the table's version you saw, so that pressing twice doesn't deal twice. */
  | { t: 'deal'; v: number }
  | ({ t: 'pick'; cards: number[] } & When)
  | ({ t: 'act'; move: Move } & When)
  /** Collect the completed hand's won heap. A drag from it can collect and transfer together. */
  | { t: 'stack'; no: number }
  | QuotedExchange
  | {
      t: 'swap'
      k: number
      with: string
      fromWon?: number
      source?: StackSource
    }
  | { t: 'lend'; to: string; c: Chips; fromWon?: number; source?: StackSource }
  | { t: 'reset' }
/** What can only be said where other people are. */
export type InRoom =
  | ({ t: 'skip'; id: string } & When)
  | { t: 'sit'; name: string }
  | { t: 'claim'; id: string }
  | { t: 'notme'; roomRevision?: number; from?: string }
  | {
      t: 'remove'
      id: string
      roomRevision?: number
      from?: string
      awaySince?: number
      awayObservedAt?: number
    }
  | { t: 'leave' }

/** Why something that was said doesn't count. Null if it does. */
export type Refusal = string | null
/** What somebody does with their hands without saying anything: chips they hold, or hidden cards they lift. */
export type Glimpse = (
  | {
      held: Chips
      source?: StackSource | StackTake
      from?: StackTake
      generation?: number
      /** The last news the sender had seen when showing the held chips. */
      atNews?: number
    }
  | { lifts: number[] }
) &
  When & {
    /** A card can be dealt without incrementing n. Modern clients also send the table version. */
    v?: number
  }

/** `room` is the room's link, `me` the secret that owns your place. */
export interface Ticket {
  room: string
  me: string
}
export interface ToServer {
  /** `i` is this request's own name. It may arrive twice, and counts once. */
  say: (
    say: (AtTable | InRoom) & { i: string },
    answer: (refused: Refusal) => void
  ) => void
  /** Play again: where people go on after this room. */
  next: (answer: (key: string) => void) => void
  show: (glimpse: Glimpse) => void
}
export interface ToBrowser<Said> {
  /** Where you are, and what there is to know about the room besides the table. */
  room: (now: RoomNow) => void
  /** How the table is now, as you may see it. Only while you have a place at it. */
  said: (said: Said) => void
  glimpse: (who: string, glimpse: Glimpse) => void
}
export type RoomNow = AtTheDoor | AtTheTable | Sealed
/** You have no place here yet. */
export interface AtTheDoor {
  is: 'door'
  people: { id: string; name: string; here: boolean }[]
  full: boolean
  /** Whether the case can supply a new person without spending saved claims. */
  newBuyIn?: boolean
  /** The place this browser had until another one took it. */
  was: string | null
}
export interface AtTheTable {
  is: 'table'
  lines: Line[]
  loans: Loan[]
  /** Leaving now lays down your cards. */
  holdsCards: boolean
}
/** The room is over. This is how it ended, and it never changes again. */
export interface Sealed {
  is: 'sealed'
  lines: Line[]
}
/** One person's line on the paper. */
export interface Line {
  id: string
  name: string
  here: boolean
  /** Open rooms show what stands on each line. After sealing only the final net remains. */
  chips?: number
  /** Their place was freed and the amount on the line went back into the case. */
  putAway?: boolean
  /** How far they are up or down, in whites. What they borrowed or lent is already in it. */
  net: number
}
/** Who lent whom how much. `from` and `to` are the ids of their lines. */
export interface Loan {
  from: string
  to: string
  n: number
}

/** Why a server doesn't let somebody in: there is no such room, or too many people are looking at it. */
export type Closed = 'gone' | 'busy'
