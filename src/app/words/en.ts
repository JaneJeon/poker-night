import type { Best } from '../../engine.ts'
import type { Words } from './words.ts'

const RANKS = [
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'jack',
  'queen',
  'king',
  'ace'
]
const capital = (word: string) => word[0].toUpperCase() + word.slice(1)
const several = (rank: number) => RANKS[rank] + (rank === 4 ? 'es' : 's')

/** What a hand is called aloud: "Pair of nines". */
function hand(best: Best): string {
  const [first, second] = best.ranks
  // The lowest straight runs to the five, though the ace is in it.
  const top = RANKS[best.run === 'wheel' ? 3 : first]
  const names = [
    `${capital(RANKS[first])} high`,
    `Pair of ${several(first)}`,
    `${capital(several(first))} and ${several(second)}`,
    `Three ${several(first)}`,
    `Straight to the ${top}`,
    `Flush, ${RANKS[first]} high`,
    `Full house, ${several(first)} over ${several(second)}`,
    `Four ${several(first)}`,
    best.run === 'top' ? 'Royal flush' : `Straight flush to the ${top}`
  ]
  return names[best.cat]
}

export const en: Words = {
  bet: ({ n }) => `Bet ${n}`,
  raisedTo: ({ n }) => `Raised to ${n}`,
  called: () => 'Called',
  allIn: ({ n }) => `All in ${n}`,
  checked: () => 'Checked',
  folded: () => 'Folded',
  first: () => '1st',
  away: () => 'Away',
  yourTurn: () => 'Your turn',
  pickTwo: () => 'Pick two',
  round: ({ round }) => ['Round 1', 'Round 2', 'Last round'][round - 1],
  won: ({ n }) => `Won ${n}`,
  hand: ({ best }) => hand(best),
  button: {
    deal: () => 'Deal',
    'next hand': () => 'Next hand',
    show: () => 'Show these two',
    fold: () => 'Fold',
    check: () => 'Check',
    call: ({ n }) => `Call ${n}`,
    bet: ({ n }) => `Bet ${n}`,
    raise: ({ n }) => `Raise to ${n}`,
    'all in': ({ n }) => `All in ${n}`,
    exchange: ({ exchange }, name) => {
      const withPile = !exchange || exchange.with === 'pot'
      return `Exchange with ${withPile ? 'the pile' : name(exchange.with)}`
    }
  },
  reason: {
    'no black in round 1': () => 'No black in round 1',
    'at most this to open': ({ n }) => `${n} at most to open round 1`,
    'no all-in in round 1': ({ who, has }, name) => {
      const rule = 'No all-ins in round 1'
      return who ? `${name(who)} has ${has} left. ${rule}` : rule
    },
    'they only have': ({ who, has }, name) =>
      `${name(who)} only has ${has} left`,
    'more to call': ({ n }) => `${n} more to call`,
    'ten whites make a red': () => '10 whites make a red',
    'one colour at a time': () => 'One colour at a time',
    'nobody can change it': () => 'No change',
    'keep some for yourself': () => 'Keep some for yourself'
  }
}
