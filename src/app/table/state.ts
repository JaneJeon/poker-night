// Everything one table knows at one moment. All of what's on the screen follows from it.
import type { Trip } from '../pace/trips.ts'
import type { Reason } from '../things/limits.ts'
import type { Said } from '../things/said.ts'
import { unpacked, type Kind, type Things } from '../things/thing.ts'
import type { Hand } from '../touch/grip.ts'

export interface TableState {
  /** What the table says, as far as it has been shown. Null until the first word from it. */
  table: Said | null
  /** Something is still going on, so nobody is asked for anything. */
  quiet: boolean
  things: Things
  /** What's still on its way. */
  trips: ReadonlyMap<string, Trip>
  hand: Hand | null
  /** Where a mouse points into one of your stacks. */
  pointed: Pointed | null
  /** Why what you just tried can't be done. It stands there until you touch something else. */
  why: Reason | null
  /** You said something, and the table hasn't answered yet. */
  said: boolean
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
  hand: null,
  pointed: null,
  why: null,
  said: false
}
