// The two lists of moves in MODEL.md, as data. "These are all the moves there are. Anything else is a fault."
import { at, whose, type At, type CardPlace, type ChipPlace } from './place.ts'

/** What has just happened at the table. Each lets some moves happen and no others. */
export type Act =
  | 'sit' // somebody sits down, or comes back to an evening they had left
  | 'home' // what you hold goes back, because something needs it or your turn is over
  | 'tidy' // "Next hand": old cards gather, winnings go onto stacks, and stacks are made level
  | 'return' // the collected cards join the deck
  | 'ante'
  | 'deal' // four each
  | 'show' // "Show these two"
  | 'bet' // a call, a bet, a raise
  | 'fold'
  | 'gather' // the bets of this round join the heap
  | 'card' // the dealer deals the next card
  | 'back' // chips nobody matched
  | 'turn' // every hidden card turns over
  | 'win'
  | 'stack' // the owner puts their winnings into their own stacks
  | 'deck' // the deck passes to the person who can deal next
  | 'exchange'
  | 'lend'
  | 'free' // a place is freed
  | 'refused' // what you said didn't count, so it goes back
  | 'say' // nothing moves
  | 'look' // you come to the table, or back to it: things are simply where they are

interface Move<P extends ChipPlace | CardPlace> {
  from: At<P>
  to: At<P>
  acts: Act[]
  /** For two places that belong to people: the same person's, or somebody else's. */
  who?: 'same' | 'other'
}

export const CHIP_MOVES: Move<ChipPlace>[] = [
  { from: 'case', to: 'stacks', acts: ['sit'] },
  {
    from: 'fingers',
    to: 'stacks',
    acts: ['home', 'refused', 'exchange', 'lend']
  },
  { from: 'cloth', to: 'stacks', acts: ['home', 'refused'] },
  { from: 'cloth', to: 'bet', acts: ['bet'] },
  { from: 'fingers', to: 'bet', acts: ['bet'] },
  { from: 'stacks', to: 'bet', acts: ['bet', 'back'], who: 'same' },
  {
    from: 'stacks',
    to: 'stacks',
    acts: ['exchange', 'lend', 'free'],
    who: 'other'
  },
  { from: 'fingers', to: 'heap', acts: ['exchange', 'bet'] },
  { from: 'cloth', to: 'heap', acts: ['bet', 'exchange'] },
  { from: 'stacks', to: 'heap', acts: ['ante', 'exchange', 'bet'] },
  { from: 'heap', to: 'stacks', acts: ['exchange', 'bet'] },
  // Last-resort change can replace paid chips with equal-value chips.
  { from: 'bet', to: 'stacks', acts: ['exchange'] },
  { from: 'bet', to: 'stacks', acts: ['bet'], who: 'same' },
  { from: 'stacks', to: 'bet', acts: ['exchange'] },
  { from: 'heap', to: 'bet', acts: ['exchange', 'bet'] },
  { from: 'bet', to: 'heap', acts: ['exchange', 'bet'] },
  { from: 'bet', to: 'bet', acts: ['exchange'], who: 'other' },
  { from: 'bet', to: 'heap', acts: ['gather'] },
  {
    from: 'bet',
    to: 'stacks',
    acts: ['back', 'refused'],
    who: 'same'
  },
  // MODEL.md knows only the way from the bet spot. But the rules give chips back at the end of the hand, and by then a bet from an
  // earlier round has joined the heap.
  { from: 'heap', to: 'stacks', acts: ['back'] },
  { from: 'heap', to: 'won', acts: ['win'] },
  { from: 'won', to: 'stacks', acts: ['tidy', 'home', 'stack'], who: 'same' },
  { from: 'stacks', to: 'won', acts: ['refused'], who: 'same' },
  { from: 'stacks', to: 'stacks', acts: ['tidy'], who: 'same' }, // levelled
  { from: 'stacks', to: 'case', acts: ['free'] }
]

export const CARD_MOVES: Move<CardPlace>[] = [
  { from: 'deck', to: 'hand', acts: ['deal'] },
  { from: 'spots', to: 'hand', acts: ['refused'] },
  { from: 'spots', to: 'open', acts: ['show'] },
  { from: 'hand', to: 'open', acts: ['show'], who: 'same' },
  { from: 'hand', to: 'hidden', acts: ['show'], who: 'same' },
  { from: 'deck', to: 'open', acts: ['card'] },
  { from: 'deck', to: 'hidden', acts: ['card'] },
  { from: 'hand', to: 'folded', acts: ['fold'], who: 'same' },
  { from: 'spots', to: 'folded', acts: ['fold'] },
  { from: 'open', to: 'folded', acts: ['fold'], who: 'same' },
  { from: 'hidden', to: 'folded', acts: ['fold'], who: 'same' },
  ...(['hand', 'spots', 'open', 'hidden', 'folded'] as const).map(
    (from): Move<CardPlace> => ({ from, to: 'return', acts: ['tidy'] })
  ),
  { from: 'return', to: 'deck', acts: ['return'] }
]

const fits = (who: Move<ChipPlace>['who'], from: string, to: string) =>
  !who || !from || !to || (who === 'same') === (from === to)

/** Whether a thing may go from here to there when this happens. */
export function listed(
  from: ChipPlace | CardPlace,
  to: ChipPlace | CardPlace,
  act: Act
): boolean {
  if (act === 'look' || from === to) return true
  return [...CHIP_MOVES, ...CARD_MOVES].some(
    m =>
      m.from === at(from) &&
      m.to === at(to) &&
      m.acts.includes(act) &&
      fits(m.who, whose(from), whose(to))
  )
}
