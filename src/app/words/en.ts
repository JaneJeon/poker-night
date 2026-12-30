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
  }
}
