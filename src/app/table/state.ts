// Everything one table knows at one moment. All of what's on the screen follows from it.
import type { Trip } from '../pace/trips.ts'
import type { Said } from '../things/said.ts'
import { unpacked, type Things } from '../things/thing.ts'
import type { Point } from '../layout/spot.ts'

export interface TableState {
  /** What the table says, as far as it has been shown. Null until the first word from it. */
  table: Said | null
  /** Something is still going on, so nobody is asked for anything. */
  quiet: boolean
  things: Things
  /** What's still on its way. */
  trips: ReadonlyMap<string, Trip>
  /** Where the chips in your fingers are. */
  hand: Point | null
}
export const EMPTY: TableState = {
  table: null,
  quiet: false,
  things: unpacked(),
  trips: new Map(),
  hand: null
}
