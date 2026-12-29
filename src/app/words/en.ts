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
  owes: ({ n }) => `Owes ${n}`,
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
    lend: ({ n }) => `Lend ${n}`,
    exchange: ({ exchange }, name) => {
      const withPile = !exchange || exchange.with === 'pot'
      return `Exchange with ${withPile ? 'the pile' : name(exchange.with)}`
    }
  },
  closingPile: 'Pile exchange',
  closingBack: n => `You get ${n} back`,
  room: {
    title: 'Poker night',
    makeRoom: 'New room',
    singlePlayer: 'Single player',
    backTo: names => {
      const last = names.at(-1)
      const before = names.slice(0, -1).join(', ')
      return `Back to the room with ${before ? `${before} and ` : ''}${last}`
    },
    backToYourRoom: 'Back to your room',
    roomResults: 'Room results',
    roomIsGone: 'That room isn’t there any more. Ask for the link again.',
    roomIsBusy: 'Too many people are looking at this room. Try again shortly.',
    opening: 'Opening the table',
    connectionLost: 'Connection lost. Trying again',
    noConnection: 'No connection. Try again.',
    tooManyRooms: 'No more rooms can be made right now.',
    roomRateLimit: 'That’s a lot of new rooms. Try again in an hour.',
    yourName: 'Your name',
    typeAName: 'Type a name first.',
    nameIsTaken: 'Someone here already has that name.',
    sitDown: 'Sit down',
    wasHereBefore: 'I was here before',
    areYou: name => `Are you ${name}?`,
    thatsMe: 'Yes, that’s me',
    notMe: 'No',
    allPlacesTaken: 'All four places are taken.',
    here: 'Here',
    freePlace: 'Free place',
    freeThisPlace: 'Free this place',
    returnWait: 'Finish this hand first. We may need these chips for change.',

    returnRefresh: 'Refresh the page, then choose again.',
    returnStale: 'The table changed. Choose again.',
    away: 'Away',
    corner: 'Menu',
    close: 'Close',
    you: 'You',
    bot: number => `Bot ${number}`,
    wonSoFar: 'Won so far',
    hasNow: n => `Has ${n}`,
    gotUpWith: n => `Got up with ${n}`,
    borrowed: (from, to, n) => `${to} borrowed ${n} from ${from}`,
    sendLink: 'Send the link',
    linkCopied: 'Link copied',
    orderOfHands: 'Order of hands',
    hands: [
      'Royal flush',
      'Straight flush',
      'Four of a kind',
      'Full house',
      'Flush',
      'Straight',
      'Three of a kind',
      'Two pair',
      'One pair',
      'High card'
    ],
    suitsDecide: 'If two hands match, the suit decides',
    lowestStraight: 'A-2-3-4-5 is the lowest straight',
    startOver: 'Start over',
    startAfresh: 'Start over',
    leave: 'Leave',
    foldAndLeave: 'Fold and leave',
    itsOver: 'It’s over',
    won: 'Won',
    playAgain: 'Play again'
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
    'unmatchable raise': ({ n }) =>
      `We can’t make change for every call at ${n}`,
    'ante needs change': () => 'Need change for the ante',
    'ten whites make a red': () => '10 whites make a red',
    'one colour at a time': () => 'One colour at a time',
    'nobody can change it': () => 'No change',
    'table changed': () => 'Check your chips',
    'exchange unknown': () =>
      'Couldn’t confirm the exchange. Check your chips.',
    'keep some for yourself': () => 'Keep some for yourself',
    'loan leaves call': () => 'That would leave a call without change'
  }
}
