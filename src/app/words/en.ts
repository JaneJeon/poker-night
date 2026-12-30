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
    noConnection: 'No connection. Try again.',
    itsOver: 'It’s over'
  }
}
