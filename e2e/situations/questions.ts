// What can be different about a table, as the one it's sent to sees it.
import type { Room } from '../../src/room.ts'

/** What the server sends to one person. */
type RoomView = ReturnType<Room['view']>
type SealedView = Extract<RoomView, { sealed: unknown }>
type AtTable = Exclude<RoomView, { sealed: unknown }> & { sealed?: undefined }
export type View = SealedView | AtTable
type Person = AtTable['players'][number]
type Hand = NonNullable<AtTable['hand']>

export const you = ({ players, me }: AtTable) =>
  players.find(({ id }) => id === me)!
const seatOf = ({ hand }: AtTable, id: string | null) =>
  hand?.seats.find(seat => seat.id === id)
const isBetween = ({ hand }: AtTable) => !hand || !!hand.over

function purse({ chips, has }: Person) {
  if (!chips) return 'none'
  if (chips >= 600) return 'a lot'
  if (!has[2]) return 'no whites'
  return has[0] && has[1] ? 'some of each' : 'one colour gone'
}

function moment(view: View) {
  if (view.sealed) return 'the room is over'
  if (!view.me) return 'at the door'
  return view.hand
    ? momentOf(view.hand)
    : view.hands
      ? 'between hands'
      : 'before the first hand'
}

function momentOf(hand: Hand) {
  if (hand.over)
    return hand.over.showdown ? 'cards compared' : 'everyone else folded'
  if (hand.faceUp) return 'all in, cards still to come'
  if (!hand.street) return hand.due ? 'the two are up' : 'choosing two'
  if (hand.due) return 'everybody has bet'
  return hand.street === 3 ? 'last round' : `round ${hand.street}`
}

function yourPart(view: View) {
  if (view.sealed) return 'read how it ended'
  if (!view.me) return view.was ? 'come in where you sat before' : 'come in'
  if (view.players.length < 2) return 'wait for more people'
  const me = you(view)
  if (isBetween(view)) {
    if (view.all === view.me) return 'have every chip'
    if (!me.chips) return 'have no chips'
    return view.deal ? 'deal' : 'wait'
  }
  const seat = seatOf(view, view.me)
  if (view.options?.check) return 'can check'
  if (view.options)
    return view.pay && !view.pay.c
      ? 'have to change a chip first'
      : 'have to pay'
  if (!seat) return 'only watch'
  if (seat.folded) return view.deal ? 'folded and deal' : 'folded and wait'
  if (view.deal) return 'deal'
  if (!view.hand?.street && !seat.ready)
    return seat.down?.every(card => card === null) ? 'cannot choose' : 'choose'
  return 'wait'
}

function whyYouWatch(view: View) {
  if (view.sealed || yourPart(view) !== 'only watch') return 'you don’t'
  return you(view).chips ? 'you came during the hand' : 'you have no chips'
}

function others(view: View) {
  if (view.sealed) return 'nobody else'
  const them = view.players.filter(({ id }) => id !== view.me)
  const isPlaying = ({ id }: Person) => !!seatOf(view, id)
  const awaited = Object.values(view.skipIn)
  if (!them.length) return 'nobody else'
  if (!view.me)
    return them.some(({ on }) => !on) ? 'is offline' : 'all there and playing' // that's all you see of them from the door
  if (awaited.some(ms => ms <= 0)) return 'can be left behind'
  if (awaited.length) return 'is offline and holds everybody up'
  if (them.some(({ on }) => !on)) return 'is offline'
  if (
    them.some(
      person => !person.chips && (isBetween(view) || !isPlaying(person))
    )
  )
    return 'is out of chips'
  if (!isBetween(view) && !them.every(isPlaying)) return 'came during the hand'
  return them.some(({ chips }) => chips >= 600)
    ? 'has a lot'
    : 'all there and playing'
}

function deckPlace(view: View) {
  if (view.sealed) return 'nowhere'
  const { me, dealer, players } = view
  const place = (id: string | null) =>
    players.findIndex(person => person.id === id)
  if (place(dealer) < 0 || place(me) < 0) return 'nowhere'
  const steps = (place(dealer) - place(me) + players.length) % players.length
  if (!steps) return 'by you'
  if (steps * 2 === players.length) return 'across'
  return steps === 1 ? 'on your left' : 'on your right'
}

const everybody = (view: View) => view.sealed ?? view.players

const PEOPLE = ['nobody', 'one', 'two', 'three', 'four']
export const QUESTIONS = {
  people: {
    answers: PEOPLE,
    of: view => PEOPLE[Math.min(4, everybody(view).length)] // who left is on the final paper too, so it can have more
  },
  when: {
    answers: [
      'at the door',
      'the room is over',
      'before the first hand',
      'between hands',
      'choosing two',
      'the two are up',
      'round 1',
      'round 2',
      'last round',
      'everybody has bet',
      'all in, cards still to come',
      'cards compared',
      'everyone else folded'
    ],
    of: moment
  },
  you: {
    answers: [
      'come in',
      'come in where you sat before',
      'read how it ended',
      'wait for more people',
      'deal',
      'choose',
      'cannot choose',
      'can check',
      'have to pay',
      'have to change a chip first',
      'wait',
      'folded and wait',
      'folded and deal',
      'only watch',
      'have no chips',
      'have every chip'
    ],
    of: yourPart
  },
  'why you only watch': {
    answers: ['you don’t', 'you came during the hand', 'you have no chips'],
    of: whyYouWatch
  },
  'your chips': {
    answers: [
      'not here yet',
      'none',
      'no whites',
      'one colour gone',
      'some of each',
      'a lot'
    ],
    of: view => (view.sealed || !view.me ? 'not here yet' : purse(you(view)))
  },
  'somebody else': {
    answers: [
      'nobody else',
      'all there and playing',
      'is out of chips',
      'has a lot',
      'came during the hand',
      'is offline',
      'is offline and holds everybody up',
      'can be left behind'
    ],
    of: others
  },
  deck: {
    answers: ['nowhere', 'by you', 'on your left', 'across', 'on your right'],
    of: deckPlace
  },
  names: {
    answers: ['short', 'long'],
    of: view =>
      everybody(view).some(({ name }) => name.length > 6) ? 'long' : 'short'
  }
} satisfies Record<string, { answers: string[]; of: (view: View) => string }>
export type Question = keyof typeof QUESTIONS
export type Answers = Record<Question, string>
export type Some = Partial<Record<Question, string[]>>

export function about(view: View) {
  return Object.fromEntries(
    Object.entries(QUESTIONS).map(([question, { of }]) => [question, of(view)])
  ) as Answers
}

export const allBut = (question: Question, ...not: string[]) =>
  QUESTIONS[question].answers.filter(answer => !not.includes(answer))
