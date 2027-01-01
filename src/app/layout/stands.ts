// Where the stacks of each colour stand on their ground. The first four are what everybody starts with, side by side. Later ones get
// the next free stand, so nothing that stands there ever has to move over.
import type { StackGround } from './layout.ts'

type Stands = StackGround['stands']

/** Four stacks wide. More of them stand behind, in the gaps between the front ones, and never so far back that they reach the words. */
export const FOUR_WIDE: Stands = {
  black: [
    [0, 0],
    [1.5, 1],
    [0, 2]
  ],
  red: [
    [1, 0],
    [0.5, 1],
    [1, 2],
    [0.5, 2]
  ],
  white: [
    [2, 0],
    [3, 0],
    [2.5, 1],
    [3, 2],
    [2, 2],
    [2.5, 2],
    [1.5, 2],
    [2.75, 1.5]
  ]
}
/** Six stacks wide, for your own. More of them stand behind on the right, because your words are over the left ones. */
export const SIX_WIDE: Stands = {
  black: [
    [0, 0],
    [3.5, 1],
    [3.5, 2]
  ],
  red: [
    [1, 0],
    [4, 0],
    [4.5, 1],
    [4, 2]
  ],
  white: [
    [2, 0],
    [3, 0],
    [5, 0],
    [5.4, 1],
    [5, 2],
    [4.5, 2],
    [5.4, 2],
    [4.25, 1.5]
  ]
}
/** A bet: the three colours close together, and more of them right behind, so that a word has room over it. */
export const BET: Stands = {
  black: [
    [0, 0],
    [0.15, 0.5]
  ],
  red: [
    [0.55, 0],
    [0.35, 0.5]
  ],
  white: [
    [1.1, 0],
    [0.85, 0.5],
    [1.1, 1]
  ]
}

/** The colours on your cloth have separate front stacks and fixed places behind them. */
export const CLOTH: Stands = {
  black: [
    [0, 0],
    [0.25, 0.5],
    [0, 1],
    [0.25, 1.5]
  ],
  red: [
    [1, 0],
    [0.75, 0.5],
    [1, 1],
    [0.75, 1.5]
  ],
  white: [
    [2, 0],
    [1.75, 0.5],
    [2, 1],
    [1.5, 1],
    [2, 0.5],
    [1.75, 1],
    [1.5, 0.5],
    [1.5, 1.5]
  ]
}
