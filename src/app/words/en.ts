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
  const names = [
    `${capital(RANKS[first])} high`,
    `Pair of ${several(first)}`,
    `${capital(several(first))} and ${several(second)}`,
    `Three ${several(first)}`,
    'Straight',
    'Flush',
    'Full house',
    `Four ${several(first)}`,
    best.run === 'top' ? 'Royal flush' : 'Straight flush'
  ]
  return names[best.cat]
}

export const en: Words = {
  language: 'en',
  bet: ({ n }) => `Bet ${n}`,
  raisedTo: ({ n }) => `Raised to ${n}`,
  called: () => 'Called',
  allIn: ({ n }) => `All in ${n}`,
  checked: () => 'Checked',
  folded: () => 'Folded',
  first: () => '1st',
  away: () => 'Away',
  nextHand: () => 'Next hand',
  yourTurn: () => 'Your turn',
  pickTwo: () => 'Pick two',
  youDeal: () => 'You deal',
  youCanDeal: () => 'You can deal',
  anotherCanDeal: () => 'Another player can deal',
  round: ({ round }) => ['Round 1', 'Round 2', 'Last round'][round - 1],
  won: ({ n }) => `Won ${n}`,
  hand: ({ best }) => hand(best),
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
    'no connection': () => 'No connection. Try again.'
  },
  you: 'You',
  bot: number => `Bot ${number}`,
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
    roomIsGone: 'That room isn’t there any more. Ask for the link again.',
    tooManyRooms: 'No more rooms can be made right now.',
    roomRateLimit: 'That’s a lot of new rooms. Try again in an hour.',
    yourName: 'Your name',
    typeAName: 'Type a name first.',
    nameIsTaken: 'Someone here already has that name.',
    sitDown: 'Sit down',
    wasHereBefore: 'I was here before',
    whoAreYou: 'Who are you?',
    areYou: name => `Are you ${name}?`,
    thatsMe: 'Yes, that’s me',
    anotherName: 'Sit down with another name',
    allPlacesTaken: 'All four places are taken.',
    opening: 'Opening the table',
    connectionLost: 'Connection lost. Trying again',
    noConnection: 'No connection. Try again.',
    othersFolded: 'You were gone, so the others folded for you',
    othersChecked: 'You were gone, so the others checked for you',
    freeThisPlace: 'Free this place',
    free: 'Free',
    leave: 'Leave',
    itsOver: 'It’s over',
    won: 'Won',
    playAgain: 'Play again',
    menu: 'Menu',
    close: 'Close',
    back: 'Back',
    wonSoFar: 'Won so far',
    away: 'Away',
    nextHand: 'Next hand',
    gotUpWith: n => `got up with ${n}`,
    borrowed: (from, n) => `borrowed ${n} from ${from}`,
    notMe: 'Not me',
    sendLink: 'Send the link',
    linkCopied: 'Link copied',
    startOver: 'Start over',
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
    lowestStraight: 'A-2-3-4-5 is the lowest straight',
    suitsDecide: 'If two hands match, the suit decides',
    foldAndLeave: 'Fold and leave'
  },
  button: {
    deal: () => 'Deal',
    'next hand': () => 'Next hand',
    'start over': () => 'Start over',
    'send the link': () => 'Send the invite link',
    'link copied': () => 'Link copied',
    'show these two': () => 'Show these two',
    fold: () => 'Fold',
    check: () => 'Check',
    call: ({ n }) => ['Call ', n],
    bet: ({ n }) => ['Bet ', n],
    raise: ({ to }) => ['Raise to ', to],
    'all in': ({ n }) => `All in ${n}`,
    exchange: ({ name }) => `Exchange with ${name ?? 'the pile'}`,
    lend: ({ n }) => `Lend ${n}`,
    'go on without': ({ name }) => `Go on without ${name}`,
    'check for': ({ name }) => `Tap again and ${name} checks`,
    'fold for': ({ name }) => `Tap again and ${name} folds`
  }
}
