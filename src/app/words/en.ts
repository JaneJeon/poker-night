import type { Words } from './words.ts'

export const en: Words = {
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
    connectionLost: 'Connection lost. Trying again',
    noConnection: 'No connection. Try again.',
    leave: 'Leave',
    itsOver: 'It’s over',
    won: 'Won',
    playAgain: 'Play again'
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
    'go on without': ({ name }) => `Go on without ${name}`,
    'check for': ({ name }) => `Tap again and ${name} checks`,
    'fold for': ({ name }) => `Tap again and ${name} folds`
  }
}
