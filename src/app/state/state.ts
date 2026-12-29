// Everything one table knows at one moment. All of what's on the screen follows from it.
import type { Point } from '../layout/spot.ts'
import type { Glimpse, QuotedExchange } from '../../wire.ts'
import type { Trip } from '../pace/trips.ts'
import type { Act } from '../things/moves.ts'
import type { Reason } from '../things/limits.ts'
import type { ChipPlace } from '../things/place.ts'
import type { Offer } from '../things/offers.ts'
import type { Said } from '../things/said.ts'
import { unpacked, type Kind, type Things } from '../things/thing.ts'
import type { Hand } from './grip.ts'

export interface DropTarget {
  place: ChipPlace
  offer: Offer
}

/** A released offer waits where it was let go, until the answer or a direct redraw of the table. */
export interface PendingExchange {
  quote: QuotedExchange
  news: number
  at: Point | null
  ids: ReadonlySet<string>
  sent: boolean
  answered: boolean
  /** The request may have counted. Its identity survives a direct redraw. */
  uncertain: boolean
}

export interface TableState {
  /** What the table says, as far as it has been shown. Null until the first word from it. */
  table: Said | null
  /** Something is still going on, so nobody is asked for anything. */
  quiet: boolean
  things: Things
  /** What's still on its way. */
  trips: ReadonlyMap<string, Trip>
  /** Unknown historical positions are redrawn directly, never animated as an act. */
  snap: boolean
  /** Recovery cancels even sounds whose first contact already played. */
  soundEpoch: number
  /** A broken line cannot play queued sounds until its next table view. */
  soundPaused: boolean
  /** The particular paced act that supplied this table. */
  soundAct: Act | null
  hand: Hand | null
  /** How far the near edges of your hidden cards are bent, from flat to a full peek. */
  peek: number
  /** Brief, unsaid actions seen at somebody else’s place. */
  glimpses: ReadonlyMap<string, Glimpse>
  /** The latest authoritative news, which may reach us before its animation. */
  latestNews: number | null
  /** The place the chips you carry are over and the offer made when they arrived there. */
  target: DropTarget | null
  /** Where a mouse points into one of your stacks. */
  pointed: Pointed | null
  /** Why what you just tried can't be done. It stands there until you touch something else. */
  why: Reason | null
  /** You said something, and the table hasn't answered yet. */
  said: boolean
  pendingExchange: PendingExchange | null
  /** An earlier receipt whose historical outcome could not be established. */
  unconfirmedExchanges: ReadonlySet<QuotedExchange>
  /** A fresh view must establish the exchange contract after a broken line. */
  exchangeReady: boolean
  /** Invalidates a button press begun before a connection or capability gap. */
  exchangePress: number
}
export interface Pointed {
  kind: Kind
  stack: number
  /** The lowest chip it would take, as a level in the stack. */
  from: number
  /** So many it would take. */
  n: number
}
export const EMPTY: TableState = {
  table: null,
  quiet: false,
  things: unpacked(),
  trips: new Map(),
  snap: false,
  soundEpoch: 0,
  soundPaused: false,
  soundAct: null,
  hand: null,
  peek: 0,
  glimpses: new Map(),
  latestNews: null,
  target: null,
  pointed: null,
  why: null,
  said: false,
  pendingExchange: null,
  unconfirmedExchanges: new Set(),
  exchangeReady: true,
  exchangePress: 0
}
