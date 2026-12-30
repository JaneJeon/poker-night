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
    itsOver: 'It’s over'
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
    'all in': ({ n }) => ['All in ', n],
    exchange: ({ name }) => `Exchange with ${name ?? 'the pile'}`,
    'go on without': ({ name }) => `Go on without ${name}`,
    'check for': ({ name }) => `Tap again and ${name} checks`,
    'fold for': ({ name }) => `Tap again and ${name} folds`
  }
}
