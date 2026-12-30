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
    connectionLost: 'Connection lost. Trying again',
    noConnection: 'No connection. Try again.',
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
  }
}
