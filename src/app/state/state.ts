// Everything one table knows at one moment. All of what's on the screen follows from it.
import type { Chips } from '../../engine.ts'
import type { DropEntry } from '../../drop-intent.ts'
import type { Point } from '../layout/spot.ts'
import type { Trip } from '../pace/trips.ts'
import type { Exchange } from '../talk/talk.ts'
import type { Act } from '../things/moves.ts'
import type { Reason } from '../things/limits.ts'
import type { ChipPlace } from '../things/place.ts'
import type { Offer } from '../things/offers.ts'
import type { Said } from '../things/said.ts'
import { unpacked, type Kind, type Things } from '../things/thing.ts'
import type { Grip, Hand } from './grip.ts'

export interface DropTarget {
  place: ChipPlace | null
  offer: Offer
  entry: DropEntry
}

/** Chips you let go of for an exchange. They wait right there until everything before it has been seen. */
export interface Released {
  says: Exchange
  at: Point | null
  ids: ReadonlySet<string>
}

/** The table waits for the browser to show each side and position at rest. */
export interface Reveal {
  stage: 'turning' | 'marking' | 'gathered' | 'joined'
  cards: readonly string[]
  finish: (as: 'readable' | 'snap' | 'look away') => void
}

/** A physical change that makes contact in place, without a trip. Each contact is a new object. */
export interface PhysicalContact {
  kind: 'card bend' | 'card settle' | 'card turn' | 'chip part'
  ids: readonly string[]
}

export interface TableState {
  /** What the table says, as far as it has been shown. Null until the first word from it. */
  table: Said | null
  /** Something is still going on, so nobody is asked for anything. */
  quiet: boolean
  things: Things
  /** What's still on its way. */
  trips: ReadonlyMap<string, Trip>
  /** Things are simply where they are: nothing is shown on its way there. */
  snap: boolean
  /** The browser is presenting the hands, the return pile or the rejoined deck. */
  reveal: Reveal | null
  /** Goes up when everything that's still to be heard is out of date. */
  soundEpoch: number
  /** What has just begun to happen, for what's heard of it. */
  soundAct: Act | null
  contact: PhysicalContact | null
  hand: Hand | null
  /** How far the near edges of your hidden cards are bent, from flat to a full peek. */
  peek: number
  /** Somebody else took these chips up and hasn't said anything yet. */
  lifted: { who: string; chips: Chips } | null
  /** The place the chips you carry are over and the offer made when they arrived there. */
  target: DropTarget | null
  /** Where a mouse points into one of your stacks. */
  pointed: Pointed | null
  /** The actual grip a mouse could take at its resting point. */
  hover: { is: Grip['is']; id?: string } | null
  /** Why what you just tried can't be done. It stands there until you touch something else. */
  why: Reason | null
  /** You said something, and the table hasn't answered yet. */
  said: boolean
  released: Released | null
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
  reveal: null,
  soundEpoch: 0,
  soundAct: null,
  contact: null,
  hand: null,
  peek: 0,
  lifted: null,
  target: null,
  pointed: null,
  hover: null,
  why: null,
  said: false,
  released: null
}
