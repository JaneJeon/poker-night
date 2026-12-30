import type { Words } from './words.ts'

export const en: Words = {
  room: {
    makeRoom: 'New room',
    singlePlayer: 'Single player',
    backTo: names => {
      const last = names.at(-1)
      const before = names.slice(0, -1).join(', ')
      return `Back to the room with ${before ? `${before} and ` : ''}${last}`
    },
    backToYourRoom: 'Back to your room',
    itsOver: 'It’s over',
    menu: 'Menu',
    close: 'Close',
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
    leave: 'Leave',
    foldAndLeave: 'Fold and leave',
    chipsStay: 'Your chips stay.',
    stay: 'Stay'
  }
}
