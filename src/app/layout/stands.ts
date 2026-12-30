// Where the stacks of each colour stand on their ground. The first four are what everybody starts with, side by side. Later ones get
// the next free stand, so nothing that stands there ever has to move over.
import type { StackGround } from './layout.ts'

type Stands = StackGround['stands']

/** Four stacks wide. More of them stand behind, in the gaps between the front ones. */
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
    [0.5, 3]
  ],
  white: [
    [2, 0],
    [3, 0],
    [2.5, 1],
    [3, 2],
    [2, 2],
    [2.5, 3],
    [1.5, 3],
    [3, 4]
  ]
}
/** Six stacks wide, for your own. */
export const SIX_WIDE: Stands = {
  black: [
    [0, 0],
    [3.5, 1],
    [3, 2]
  ],
  red: [
    [1, 0],
    [4, 0],
    [2.5, 1],
    [2, 2]
  ],
  white: [
    [2, 0],
    [3, 0],
    [5, 0],
    [4.5, 1],
    [5, 2],
    [4, 2],
    [1.5, 1],
    [0.5, 1]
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
