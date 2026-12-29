// What your own hand is doing. Only your own page knows these: the server never hears of them, so they aren't in anything it sends.
import * as E from '../../src/engine.ts'
import type { Step } from '../moments.ts'
import {
  allBut,
  you,
  type Question,
  type Some,
  type View
} from './questions.ts'
import { ASKED, BETTING } from './words.ts'

const CARD = '.fan [data-do=mark]'
const stack = (colour: number) => `.purse .slot[data-arg=${'krw'[colour]}]`
const colours = (view: View) => {
  if (view.sealed || !view.me) return []
  const has = you(view).has
  const over = view.hand?.over
  const won = over?.got?.[view.me]
  const stocks =
    won && !over.stacked?.includes(view.me) && won.every((n, i) => has[i] >= n)
      ? E.plus(has, won, -1)
      : has
  return [0, 1, 2].filter(colour => stocks[colour])
}

// Choose a chip that can be laid out under the current betting limit.
const stageable = (view: View) => {
  if (view.sealed || !view.me || !view.hand || !view.options) return []
  const seat = view.hand.seats.find(seat => seat.id === view.me)
  if (!seat) return []
  const limit = Math.max(view.options.max - seat.bet, view.options.call)
  return colours(view).filter(
    colour =>
      !(colour === 0 && view.hand!.street === 1) && [50, 10, 1][colour] <= limit
  )
}

interface Hand {
  /** Only then can it happen. */
  needs: Some
  because: string
  /** It looks different with each answer to this. */
  seenWith: Question
  available?: (view: View) => boolean
  steps: (view: View) => Step[]
}

export const HANDS: Record<string, Hand> = {
  'one card is picked': {
    needs: { you: ['choose'], people: ['two', 'three', 'four'] },
    because: 'two cards are chosen once',
    seenWith: 'people',
    steps: () => [['tap', CARD, 1]]
  },
  'two cards are picked': {
    needs: { you: ['choose'], people: ['two', 'three', 'four'] },
    because: 'two cards are chosen once',
    seenWith: 'people',
    steps: () => [
      ['tap', CARD, 0],
      ['tap', CARD, 0]
    ]
  },
  'a card is carried': {
    needs: { you: ['choose'] },
    because: 'two cards are chosen once',
    seenWith: 'names',
    steps: () => [['carry', CARD, 2]]
  },
  'a picked card is carried back': {
    needs: { you: ['choose'] },
    because: 'two cards are chosen once',
    seenWith: 'names',
    steps: () => [
      ['tap', CARD, 0],
      ['carry', '.pub [data-do=mark]', 0]
    ]
  },
  'chips are carried': {
    needs: {
      you: [...ASKED, 'wait'],
      'your chips': allBut('your chips', 'not here yet', 'none')
    },
    because: 'nobody can take up chips they don’t have',
    seenWith: 'your chips',
    available: view => colours(view).length > 0,
    steps: view => [['carry', stack(colours(view).at(-1)!), -1]]
  },
  'chips are laid out': {
    needs: {
      you: ASKED,
      'your chips': allBut('your chips', 'not here yet', 'none')
    },
    because: 'chips are laid out for a bet, by whoever has some',
    seenWith: 'your chips',
    available: view => stageable(view).length > 0,
    steps: view => [['lay', stack(stageable(view).at(-1)!), -1]]
  },
  'chips of every colour are laid out': {
    needs: { you: ASKED, when: ['round 2', 'last round'] },
    because:
      'all three colours can be laid out only during betting after round 1, when black chips are allowed',
    seenWith: 'when',
    available: view => {
      if (view.sealed || !view.me || !view.hand || !view.options) return false
      const seat = view.hand.seats.find(seat => seat.id === view.me)
      return (
        view.hand.street > 1 &&
        colours(view).length === 3 &&
        view.options.call === 0 &&
        !!seat &&
        view.options.max - seat.bet >= 61
      )
    },
    steps: () => [0, 1, 2].map(colour => ['lay', stack(colour), -1])
  },
  'your hidden cards are lifted': {
    needs: {
      you: [...ASKED, 'wait', 'deal'],
      when: [...BETTING, 'the two are up', 'everybody has bet']
    },
    because:
      'nobody has hidden cards before two are up, or after they’re all open',
    seenWith: 'when',
    steps: () => [['lift', '.touch']]
  },
  'your main button is held down': {
    needs: { you: [...ASKED, 'deal', 'folded and deal'] },
    because: 'only whoever has to deal or bet has one',
    seenWith: 'you',
    steps: () => [['press', '.keys .go']]
  },
  'the menu is open': {
    needs: {
      people: allBut('people', 'nobody'),
      when: allBut('when', 'at the door', 'the room is over')
    },
    because: 'nobody is there to open it',
    seenWith: 'people',
    steps: () => [['tap', '.menu']]
  }
}
