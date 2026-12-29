// What you can say to a table. It goes to the server, or to the rules and the bots inside the page, and the table can't tell which.
import type { Move } from '../../engine.ts'
import type { AtTable, Glimpse, InRoom } from '../../wire.ts'
import type { Said } from '../things/said.ts'

export type Say = AtTable | InRoom

export const act = ({ hand }: Said, move: Move): Say => {
  return { t: 'act', move, no: hand!.no, n: hand!.n }
}

export interface Hears {
  /** How the table you sit at is now. */
  said: (said: Said) => void
  /** What you said doesn't count, and why. The table is as it was. */
  refused: (why: string, say?: Say) => void
  /** The request counted, and its resulting view has already been sent. */
  accepted?: (say: Say) => void
  /** A sent exchange may have counted, but no receipt has settled its outcome. */
  uncertainExchange?: (say: Extract<Say, { t: 'exchange' }>) => void
  /** A capable writer refused the exact retry. Its earlier outcome remains unknown. */
  unconfirmedExchange?: (say: Extract<Say, { t: 'exchange' }>) => void
  /** What somebody else does with their hands. */
  glimpse: (who: string, glimpse: Glimpse) => void
  /** The connection was lost: nothing unsaid should linger. */
  forgetGlimpses?: () => void
}
export interface Talk {
  say: (say: Say) => void
  /** Lets the others see what you do with your hands. Nobody answers, and it may get lost. */
  show: (glimpse: Glimpse) => void
  leave: () => void
}
