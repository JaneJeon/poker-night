// A word on the table, as what it says and not yet as text. Korean and English both turn each of these into text (words/).
import type { Best } from '../../engine.ts'

/** Something that stands by a thing, by a name, or along the top edge. */
export type Word =
  | { say: 'bet'; n: number }
  | { say: 'raisedTo'; n: number }
  | { say: 'called' }
  | { say: 'allIn'; n: number }
  | { say: 'checked' }
  | { say: 'folded' }
  | { say: 'first' }
  | { say: 'away' }
  | { say: 'nextHand' }
  | { say: 'yourTurn' }
  | { say: 'pickTwo' }
  | { say: 'youDeal' }
  | { say: 'youCanDeal' }
  | { say: 'anotherCanDeal' }
  | { say: 'round'; round: 1 | 2 | 3 }
  | { say: 'won'; n: number }
  | { say: 'hand'; best: Best }
