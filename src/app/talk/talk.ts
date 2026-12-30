// What you can say to a table. The table can't tell where it goes from there.
import type { Chips, Move } from '../../engine.ts'
import type { Said } from '../things/said.ts'

export type Say =
  | { t: 'deal' }
  | { t: 'pick'; cards: number[] }
  | { t: 'act'; move: Move; no: number; n: number }
  /** Put what you won in that hand onto your stacks. */
  | { t: 'stack'; no: number }
  | Exchange
  | { t: 'lend'; to: string; c: Chips; fromWon?: number }
  | { t: 'start over' }

/** You give `c` to somebody, or to the pile ('pot'), and get `back`. */
export interface Exchange {
  t: 'exchange'
  with: string
  c: Chips
  back: Chips
  /** The single exchanges of the rules that make this one, in order. */
  by: number[]
  /** The hand it was won in, if the chips come off your won heap. */
  fromWon?: number
}

export const act = ({ hand }: Said, move: Move): Say => {
  return { t: 'act', move, no: hand!.no, n: hand!.n }
}

export interface Hears {
  /** How the table you sit at is now. */
  said: (said: Said) => void
  /** What you said doesn't count. The table is as it was. */
  refused: () => void
  /** Somebody took up these chips and hasn't said anything yet. */
  lifted: (who: string, chips: Chips) => void
}
export interface Talk {
  say: (say: Say) => void
  leave: () => void
}
