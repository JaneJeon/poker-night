// What you can say to a table. The table can't tell where it goes from there.
import type { Chips, Move } from '../../engine.ts'
import type { Reason } from '../things/limits.ts'
import type { Said } from '../things/said.ts'

export type Say =
  | { t: 'deal'; v?: number }
  | { t: 'pick'; cards: number[]; no?: number }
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
  /** How the table you sit at is now. `isAnswer` is false while what you said last hasn't been heard there yet. */
  said: (said: Said, isAnswer?: boolean, looking?: boolean) => void
  /** What you said doesn't count. The table is as it was. */
  refused: (why?: Reason) => void
  /** Somebody took up these chips and hasn't said anything yet. */
  lifted: (who: string, chips: Chips) => void
  /** Somebody lifts the edges of these of their hidden cards. */
  looks: (who: string, spots: number[]) => void
}
/** What your hands do before you say anything. The others at a table see it. */
export type Gesture =
  | { is: 'holding'; chips: Chips }
  /** The edges of these of your hidden cards are up. */
  | { is: 'looking'; spots: number[] }
export interface Talk {
  say: (say: Say) => void
  show?: (gesture: Gesture) => void
  leave: () => void
}
