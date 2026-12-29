// What you can say to a table. It goes to the server, or to the rules and the bots inside the page, and the table can't tell which.
import type { Chips, Move } from '../../engine.ts'
import type { Said } from '../things/said.ts'

/** The hand and how many decisions it had seen when you said it, so that a late word can't count for something else. */
export interface When {
  no: number
  n: number
}
export type Say =
  | { t: 'deal' }
  | ({ t: 'pick'; cards: number[] } & When)
  | ({ t: 'act'; move: Move } & When)
  | { t: 'swap'; k: number; with: string }
  | { t: 'lend'; to: string; c: Chips }

export const act = ({ hand }: Said, move: Move): Say => {
  return { t: 'act', move, no: hand!.no, n: hand!.n }
}

export interface Hears {
  /** How the table is now. */
  said: (said: Said) => void
  /** What you said doesn't count. The table is as it was. */
  refused: () => void
}
export interface Talk {
  say: (say: Say) => void
  leave: () => void
}
