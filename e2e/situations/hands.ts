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
export const BET_BUTTON =
  '.keys .go:is([data-do=deal],[data-do=check],[data-do=call],[data-do=raise],[data-do=swap])'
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

const mayChoose = (view: View) => {
  if (view.sealed || !view.me || !view.hand) return false
  const hand = view.hand
  const seat = hand.seats.find(seat => seat.id === view.me)
  return (
    !hand.street &&
    !hand.due &&
    !hand.over &&
    !!seat &&
    !seat.folded &&
    !seat.ready &&
    !!seat.down?.every(card => card !== null)
  )
}

interface Hand {
  /** Declared conditions for the representative picture and excluded answers. */
  needs: Some
  because: string
  /** It looks different with each answer to this. */
  seenWith: Question
  /** The action offered by this actual view, independent of the exclusions. */
  available: (view: View) => boolean
  steps: (view: View) => Step[]
}

export const HANDS: Record<string, Hand> = {
  'one card is picked': {
    needs: { you: ['choose'], people: ['two', 'three', 'four'] },
    because: 'two cards are chosen once',
    seenWith: 'people',
    available: mayChoose,
    steps: () => [['tap', CARD, 1]]
  },
  'two cards are picked': {
    needs: { you: ['choose'], people: ['two', 'three', 'four'] },
    because: 'two cards are chosen once',
    seenWith: 'people',
    available: mayChoose,
    steps: () => [
      ['tap', CARD, 0],
      ['tap', CARD, 0]
    ]
  },
  'a card is carried': {
    needs: { you: ['choose'] },
    because: 'two cards are chosen once',
    seenWith: 'names',
    available: mayChoose,
    steps: () => [['carry', CARD, 2]]
  },
  'a picked card is carried back': {
    needs: { you: ['choose'] },
    because: 'two cards are chosen once',
    seenWith: 'names',
    available: mayChoose,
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
      when: [
        'choosing two',
        'the two are up',
        ...BETTING,
        'everybody has bet',
        'everyone else folded'
      ]
    },
    because:
      'cards can be lifted once laid face down, while they are still private',
    seenWith: 'when',
    available: view => {
      if (view.sealed || !view.me || !view.hand) return false
      const hand = view.hand
      const seat = hand.seats.find(seat => seat.id === view.me)
      return (
        !!seat &&
        !seat.folded &&
        !!seat.down?.some(card => card !== null) &&
        (hand.street > 0 || seat.ready || hand.due || !!hand.over) &&
        !(hand.over ? hand.over.shown.includes(view.me) : hand.faceUp)
      )
    },
    steps: () => [['lift', '.touch']]
  },
  'your deal or betting button is held down': {
    needs: { you: [...ASKED, 'deal', 'folded and deal'] },
    because: 'only whoever has to deal or bet has a deal or betting button',
    seenWith: 'you',
    available: view =>
      !view.sealed && !!view.me && (!!view.options || view.deal),
    steps: () => [['press', BET_BUTTON]]
  },
  'the menu is open': {
    needs: {
      when: allBut('when', 'the room is over')
    },
    because: 'the open room has a menu, including before anyone sits',
    seenWith: 'people',
    available: view => !view.sealed,
    steps: () => [['tap', '.strip .icon-button']]
  }
}
