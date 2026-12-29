// Which situations are there, and which of them does nobody look at?
//
// Whoever builds the table has certain moments in mind: four people, all there, their own turn. So the moments it's judged by aren't only
// picked by hand. QUESTIONS says what can be different about a table, as the one it's sent to sees it. Random evenings show which answers
// come up together, and moments.ts takes the fewest tables that show all of them.
//
// A combination that never comes up has to be in NEVER with the reason, or situations.test.ts fails. When something is wrong in a
// situation that has no picture, add the question that's missing, and its pictures come by themselves.
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'

export interface Moment {
  name: string
  ask: string
  /** What the server sends. Nothing on the title screen, or when the room is gone. */
  view: any
  path?: string
  /** What the browser has written down. */
  keep?: Record<string, string>
  ws?: 'gone' | ''
  /** What your own hand does before anyone looks (hand.mjs). */
  doing?: Step[]
}
export type Step = [
  what: 'tap' | 'carry' | 'press' | 'lift',
  selector: string,
  which?: number
]
type Random = (below: number) => number

export function dice(seed: number): Random {
  let last = seed
  return below => {
    last = (last * 48271) % 2147483647
    return last % below
  }
}

// ---------------------------------------------------------------- what's true of a table

const you = (view: any) => view.players.find(({ id }: any) => id === view.me)
const seatOf = (view: any, id: string) =>
  view.hand?.seats.find((seat: any) => seat.id === id)
const isBetween = (view: any) => !view.hand || !!view.hand.over

function purse({ chips, has }: any) {
  if (!chips) return 'none'
  if (chips >= 600) return 'a lot'
  if (!has[2]) return 'no whites'
  return has[0] && has[1] ? 'some of each' : 'one colour gone'
}

function moment({ me, hand, sealed }: any) {
  if (sealed) return 'the room is over'
  if (!me) return 'at the door'
  if (!hand) return 'before the first hand'
  if (hand.over)
    return hand.over.showdown ? 'cards compared' : 'everyone else folded'
  if (hand.faceUp) return 'all in, one card to come'
  if (!hand.street) return hand.due ? 'the two are up' : 'choosing two'
  if (hand.due) return 'everybody has bet'
  return hand.street === 3 ? 'last round' : `round ${hand.street}`
}

function yourPart(view: any) {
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
  return !view.hand.street && !seat.ready ? 'choose' : 'wait'
}

function whyYouWatch(view: any) {
  if (yourPart(view) !== 'only watch') return 'you don’t'
  return you(view).chips ? 'you came during the hand' : 'you have no chips'
}

function others(view: any) {
  if (view.sealed) return 'nobody else'
  const them = view.players.filter(({ id }: any) => id !== view.me)
  const isPlaying = ({ id }: any) => !!seatOf(view, id)
  const awaited = Object.values(view.skipIn) as number[]
  if (!them.length) return 'nobody else'
  if (!view.me)
    return them.some(({ on }: any) => !on)
      ? 'is offline'
      : 'all there and playing' // that's all you see of them from the door
  if (awaited.some(ms => ms <= 0)) return 'can be left behind'
  if (awaited.length) return 'is offline and holds everybody up'
  if (them.some(({ on }: any) => !on)) return 'is offline'
  if (
    them.some(
      (person: any) => !person.chips && (isBetween(view) || !isPlaying(person))
    )
  )
    return 'is out of chips'
  if (!isBetween(view) && !them.every(isPlaying)) return 'came during the hand'
  return them.some(({ chips }: any) => chips >= 600)
    ? 'has a lot'
    : 'all there and playing'
}

function deckPlace({ me, dealer, players }: any) {
  const place = (id: string) =>
    players.findIndex((person: any) => person.id === id)
  if (place(dealer) < 0 || place(me) < 0) return 'nowhere'
  const steps = (place(dealer) - place(me) + players.length) % players.length
  if (!steps) return 'by you'
  if (steps * 2 === players.length) return 'across'
  return steps === 1 ? 'on your left' : 'on your right'
}

const PEOPLE = ['nobody', 'one', 'two', 'three', 'four']
export const QUESTIONS = {
  people: {
    answers: PEOPLE,
    of: ({ players, sealed }: any) =>
      PEOPLE[Math.min(4, (sealed ?? players).length)]
  },
  when: {
    answers: [
      'at the door',
      'the room is over',
      'before the first hand',
      'choosing two',
      'the two are up',
      'round 1',
      'round 2',
      'last round',
      'everybody has bet',
      'all in, one card to come',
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
    of: (view: any) => (view.me ? purse(you(view)) : 'not here yet')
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
    of: ({ players, sealed }: any) =>
      (sealed ?? players).some(({ name }: any) => name.length > 6)
        ? 'long'
        : 'short'
  }
} satisfies Record<string, { answers: string[]; of: (view: any) => string }>
export type Question = keyof typeof QUESTIONS
export type Answers = Record<Question, string>
type Some = Partial<Record<Question, string[]>>

export function about(view: any) {
  return Object.fromEntries(
    Object.entries(QUESTIONS).map(([question, { of }]) => [question, of(view)])
  ) as Answers
}

// These change what the other one looks like or means, so every answer to the one has to be seen with every answer to the other.
const CROSSED: [Question, Question][] = [
  ['when', 'people'],
  ['when', 'you'],
  ['when', 'somebody else'],
  ['when', 'names'],
  ['you', 'your chips'],
  ['people', 'deck']
]
const ALONE: Question[] = ['why you only watch']

// ---------------------------------------------------------------- what your own hand is doing

const allBut = (question: Question, ...not: string[]) =>
  QUESTIONS[question].answers.filter(answer => !not.includes(answer))
const COMING_IN = ['come in', 'come in where you sat before']
const OUTSIDE = [...COMING_IN, 'read how it ended']
const HAND = [
  'choosing two',
  'the two are up',
  'round 1',
  'round 2',
  'last round',
  'everybody has bet',
  'all in, one card to come'
]
const BETTING = ['round 1', 'round 2', 'last round']
const OVER = ['cards compared', 'everyone else folded']
const ASKED = ['can check', 'have to pay', 'have to change a chip first']
const DUE = ['the two are up', 'everybody has bet', 'all in, one card to come']

const CARD = '.fan [data-do=mark]'
const stack = (colour: number) => `.purse .slot[data-arg=${'krw'[colour]}]`
const colours = (view: any) => [0, 1, 2].filter(colour => you(view).has[colour])

interface Hand {
  /** Only then can it happen. */
  needs: Some
  because: string
  /** It looks different with each answer to this. */
  seenWith: Question
  steps: (view: any) => Step[]
}
// Only your own page knows these: the server never hears of them, so they aren't in anything it sends.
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
    steps: view => [['carry', stack(colours(view).at(-1)!), -1]]
  },
  'chips are laid out': {
    needs: {
      you: ASKED,
      'your chips': allBut('your chips', 'not here yet', 'none')
    },
    because: 'chips are laid out for a bet, by whoever has some',
    seenWith: 'your chips',
    steps: view => [['tap', stack(colours(view).at(-1)!), -1]]
  },
  'chips of every colour are laid out': {
    needs: { you: ASKED, when: BETTING },
    because: 'chips are laid out for a bet',
    seenWith: 'when',
    steps: view => colours(view).map(colour => ['tap', stack(colour), -1])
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
const fits = (some: Some, answers: Partial<Answers>) =>
  Object.entries(some).every(([question, list]) =>
    list.includes(answers[question as Question]!)
  )

/** The combinations one table shows, with what your own hand is doing. */
export function shown(answers: Answers, hand?: string) {
  if (hand)
    return [
      `${hand} + ${HANDS[hand].seenWith}: ${answers[HANDS[hand].seenWith]}`
    ]
  return [
    ...CROSSED.map(([a, b]) => `${a}: ${answers[a]} + ${b}: ${answers[b]}`),
    ...ALONE.map(question => `${question}: ${answers[question]}`)
  ]
}
/** Every combination there could be, possible or not. */
export function imaginable() {
  return [
    ...CROSSED.flatMap(([a, b]) =>
      QUESTIONS[a].answers.flatMap(x =>
        QUESTIONS[b].answers.map(y => `${a}: ${x} + ${b}: ${y}`)
      )
    ),
    ...ALONE.flatMap(question =>
      QUESTIONS[question].answers.map(answer => `${question}: ${answer}`)
    ),
    ...Object.entries(HANDS).flatMap(([hand, { seenWith }]) =>
      QUESTIONS[seenWith].answers.map(
        answer => `${hand} + ${seenWith}: ${answer}`
      )
    )
  ]
}

// ---------------------------------------------------------------- what can't happen together

export const NEVER: { when: Some; never: Some; because: string }[] = [
  {
    when: { when: ['at the door'] },
    never: { you: allBut('you', ...COMING_IN) },
    because: 'whoever isn’t sitting can only come in'
  },
  {
    when: { when: allBut('when', 'at the door') },
    never: { you: COMING_IN },
    because: 'whoever sits has come in'
  },
  {
    when: { you: OUTSIDE },
    never: { 'your chips': allBut('your chips', 'not here yet') },
    because: 'chips come with the seat'
  },
  {
    when: { you: allBut('you', ...OUTSIDE) },
    never: { 'your chips': ['not here yet'] },
    because: 'chips come with the seat'
  },
  {
    when: { when: ['the room is over'] },
    never: {
      you: allBut('you', 'read how it ended'),
      'somebody else': allBut('somebody else', 'nobody else')
    },
    because: 'a room that is over only says how it ended'
  },
  {
    when: { when: allBut('when', 'the room is over') },
    never: { you: ['read how it ended'] },
    because: 'nothing has ended yet'
  },
  {
    when: { when: ['before the first hand', ...OVER] },
    never: { you: ['only watch'] },
    because: 'there’s no hand to watch'
  },
  {
    when: { people: ['nobody'] },
    never: {
      when: allBut('when', 'at the door'),
      deck: allBut('deck', 'nowhere')
    },
    because: 'nobody is there to see it, or to have the deck'
  },
  {
    when: { people: ['one'] },
    never: {
      when: [...HAND, ...OVER, 'the room is over'],
      deck: ['on your left', 'across', 'on your right']
    },
    because: 'nobody plays alone, and only a room somebody played in can end'
  },
  {
    when: { people: ['two'] },
    never: { deck: ['on your left', 'on your right'] },
    because: 'the other one sits across'
  },
  {
    when: { people: ['three'] },
    never: { deck: ['across'] },
    because: 'with three, nobody sits across'
  },
  {
    when: { you: ['wait for more people'] },
    never: {
      when: [...HAND, ...OVER],
      'your chips': allBut('your chips', 'some of each')
    },
    because: 'nobody plays alone, and alone nothing happens to your chips'
  },
  {
    when: { when: allBut('when', 'choosing two') },
    never: { you: ['choose'] },
    because: 'two cards are chosen once'
  },
  {
    when: { when: allBut('when', ...BETTING) },
    never: { you: ['can check', 'have to pay', 'have to change a chip first'] },
    because: 'only a round of betting asks for chips'
  },
  {
    when: { when: ['choosing two', ...BETTING] },
    never: { you: ['deal', 'folded and deal'] },
    because: 'the next card waits until everybody is done'
  },
  {
    when: { when: ['before the first hand', ...OVER] },
    never: { you: ['folded and wait', 'folded and deal'] },
    because: 'folding ends with the hand'
  },
  {
    when: { when: HAND },
    never: { you: ['have no chips', 'have every chip'] },
    because: 'during a hand that’s being all in, or only watching'
  },
  {
    when: { you: ['have every chip'] },
    never: { 'your chips': allBut('your chips', 'a lot') },
    because: 'every chip is a lot'
  },
  {
    when: { you: ['have no chips'] },
    never: { 'your chips': allBut('your chips', 'none') },
    because: 'none is none'
  },
  {
    when: { you: ['can check', 'have to pay', 'have to change a chip first'] },
    never: { 'your chips': ['none'] },
    because: 'nobody without chips is asked for any'
  },
  {
    when: { when: [...HAND, ...OVER] },
    never: { 'somebody else': ['nobody else'] },
    because: 'nobody plays alone'
  },
  {
    when: { when: allBut('when', 'choosing two', ...BETTING) },
    never: {
      'somebody else': [
        'is offline and holds everybody up',
        'can be left behind'
      ]
    },
    because:
      'only whoever has to choose or bet is waited for; the deck goes on without its holder'
  },
  {
    when: { when: ['before the first hand', ...OVER] },
    never: { 'somebody else': ['came during the hand'] },
    because: 'there’s no hand to come into'
  },
  {
    when: { when: ['at the door'] },
    never: {
      'somebody else': allBut(
        'somebody else',
        'nobody else',
        'all there and playing',
        'is offline'
      )
    },
    because: 'from the door you only see who’s there'
  }
]

/** Why a combination can't happen, if it can't. */
export function whyNever(combination: string) {
  const parts = combination.split(' + ')
  const hand = HANDS[parts[0]]
  const answers = Object.fromEntries(
    parts.slice(hand ? 1 : 0).map(part => part.split(': '))
  ) as Partial<Answers>
  if (hand)
    return hand.needs[hand.seenWith]?.includes(answers[hand.seenWith]!) ===
      false
      ? hand.because
      : undefined
  const isOneOf = (some: Some) =>
    Object.entries(some).some(([question, list]) =>
      list.includes(answers[question as Question] ?? '')
    )
  return NEVER.find(({ when, never }) => isOneOf(when) && isOneOf(never))
    ?.because
}

// ---------------------------------------------------------------- random evenings

const IDS = ['me', 'mom', 'dad', 'sis']
const SHORT = ['Me', 'Mom', 'Dad', 'Sis']
const LONG = ['Me', '할아버지할머니', 'Grandma Sophia', 'Maximiliana']

/** A room in which some lines are down. Whoever's line has been down for a while can be left behind. */
function view(room: Room, offline: Set<string>, isLate: boolean, me: string) {
  const lines = IDS.map(id =>
    offline.has(id)
      ? [id, room.now - (isLate ? 5000 : 1000)]
      : [`${id} 1`, room.now]
  )
  room.heard = Object.fromEntries(lines)
  return room.view(me)
}

/** Moves chips about without making any, so that somebody has a lot, nothing, one white, or a colour less. */
function upset({ players }: E.Table, random: Random) {
  const from = players[random(players.length)]
  const to = players[random(players.length)]
  const move = (giver: E.Player, taker: E.Player, chips: E.Chips) => {
    giver.has = E.plus(giver.has, chips, -1)
    taker.has = E.plus(taker.has, chips)
    for (const person of [giver, taker]) person.chips = E.worth(person.has)
  }
  if (from === to) return
  const [blacks, reds, whites] = from.has
  const kind = random(7)
  if (kind === 0) move(from, to, from.has)
  else if (kind === 1)
    for (const person of players.filter(other => other !== to && random(5)))
      move(person, to, person.has)
  else if (kind < 4) {
    const colour = random(2) ? 2 : random(3)
    const chips = from.has.map((n, i) => (i === colour ? n : 0)) as E.Chips
    if (E.worth(chips) < from.chips) move(from, to, chips)
  } else if (kind < 6) {
    if (whites) move(from, to, [blacks, reds, whites - 1])
  } else {
    // One person has nothing but blacks, and all of them.
    for (const person of players.filter(other => other !== to))
      move(person, to, [person.has[0], 0, 0])
    move(to, from, [0, to.has[1], to.has[2]])
  }
}

function bet(table: E.Table, random: Random) {
  const { id } = table.hand!.seats[table.hand!.turn]
  const options = E.options(table, id)!
  const free: E.Move = options.check ? { k: 'check' } : { k: 'call' }
  let move: E.Move = free
  if (!random(7)) move = { k: 'fold' }
  else if (options.max && !random(3))
    move = {
      k: 'raise',
      to: random(3)
        ? Math.min(options.max, options.min + random(12))
        : options.max
    }
  try {
    E.act(table, id, move)
  } catch {
    // They don't have the right chips for it.
    const first = E.owes(table, id)?.change
    if (first) E.swap(table, id, first.k, first.who)
    else E.act(table, id, options.check ? free : { k: 'fold' })
  }
}

function evening(random: Random, see: (view: any) => void) {
  const room = new Room(undefined, 1e9)
  const table = room.t
  const people = random(5)
  const names = random(4) ? SHORT : LONG
  const offline = new Set<string>()
  const linesDrop = !random(3)
  const everybodyMakesReds = !random(3) // of their whites, and then can't pay a small bet
  const sit = (id: string) => {
    E.sit(table, id, names[IDS.indexOf(id)])
    room.playerOf[id] = id
  }

  const look = () => {
    const isLate = !!random(2)
    if (room.playerOf.me && !offline.has('me'))
      see(view(room, offline, isLate, 'me'))
    if (table.players.length && random(6)) return
    see(view(room, offline, isLate, 'stranger'))
    if (!offline.size) return
    room.formerPlayerOf.stranger = [...offline][0]
    see(view(room, offline, isLate, 'stranger'))
    room.formerPlayerOf = {}
  }
  const comeAndGo = () => {
    if (!linesDrop && random(4)) return
    const person = table.players[random(table.players.length)]
    if (offline.delete(person.id)) return
    if (!random(4)) E.quit(table, person.id) // "Fold and leave"
    offline.add(person.id)
  }
  const makeReds = (id: string) => {
    try {
      while (E.player(table, id).has[2] >= 10) E.swap(table, id, 2)
    } catch {
      // Nobody has a red to give.
    }
  }
  const choose = () => {
    const open = table.hand!.seats.filter(seat => !seat.folded && !seat.pick)
    const { id, down } = open[random(open.length)]
    if (!offline.has(id) || !random(3)) E.pick(table, id, down.slice(0, 2))
    else if (random(2)) E.skip(table, id)
    else offline.delete(id)
  }
  const play = () => {
    while (E.playing(table)) {
      look()
      comeAndGo()
      if (!E.playing(table)) return
      look()
      const hand = table.hand!
      const free = IDS.find(id => !room.playerOf[id])
      if (free && !random(12)) sit(free)
      if (hand.due) E.nextCard(table)
      else if (!hand.street) choose()
      else {
        if (everybodyMakesReds || !random(6)) makeReds(hand.seats[hand.turn].id)
        bet(table, random)
      }
    }
  }

  IDS.slice(0, people).forEach(sit)
  look()
  if (people < 2) return
  for (let i = random(4); i > 0; i--) upset(table, random)
  table.dealer = IDS[random(people)]
  for (let hands = 0; hands < 3; hands++) {
    comeAndGo()
    look()
    const inn = table.players
      .filter(({ id, chips }) => chips && !offline.has(id))
      .map(({ id }) => id)
    if (inn.length < 2) break
    E.deal(table, random, 0, room.keeper(), inn)
    play()
    look()
  }
  if (!table.hands) return // there's nothing to end
  room.seal()
  see(room.view('stranger'))
}

let found: Map<string, any> | null = null
/** One table for each set of answers that comes up. The dice are always the same, so the pictures are too. */
export function possible(evenings = 12_000, seed = 11) {
  if (found && evenings === 12_000) return found
  const tables = new Map<string, any>()
  const random = dice(seed)
  for (let i = 0; i < evenings; i++)
    evening(random, view => {
      const answers = JSON.stringify(about(view))
      if (!tables.has(answers)) tables.set(answers, structuredClone(view))
    })
  if (evenings === 12_000) found = tables
  return tables
}

// ---------------------------------------------------------------- the fewest that show the rest

function title(answers: Answers) {
  const them = answers['somebody else']
  const isUsual = them === 'nobody else' || them === 'all there and playing'
  const part =
    answers.you === 'only watch'
      ? answers['why you only watch']
      : `you ${answers.you}`
  const isAtDoor = answers.when === 'at the door'
  const parts = [
    isAtDoor ? 'the door' : answers.when,
    `${answers.people} ${isAtDoor ? 'inside' : 'at the table'}`,
    isUsual ? '' : `somebody ${them}`,
    isAtDoor || answers['your chips'] === 'some of each'
      ? ''
      : `your chips: ${answers['your chips']}`,
    part,
    answers.names === 'long' ? 'long names' : ''
  ]
  const text = parts.filter(Boolean).join(', ')
  return text[0].toUpperCase() + text.slice(1)
}

/** Everything a moment could be: each table, with your hand at rest and with everything it can do there. */
function candidates() {
  return [...possible()].flatMap(([text, view]) => {
    const answers = JSON.parse(text) as Answers
    const hands = Object.keys(HANDS).filter(hand =>
      fits(HANDS[hand].needs, answers)
    )
    return [undefined, ...hands].map(hand => ({
      view,
      answers,
      hand,
      shows: shown(answers, hand)
    }))
  })
}
export const happens = () => new Set(candidates().flatMap(({ shows }) => shows))

/** The fewest moments that show every combination that's possible and not in `have`. */
export function missing(have: Moment[]): Moment[] {
  const seen = new Set(
    have
      .filter(({ view, doing }) => view && !doing)
      .flatMap(({ view }) => shown(about(view)))
  )
  const all = candidates()
  const added: Moment[] = []
  for (;;) {
    const news = all.map(
      ({ shows }) => shows.filter(combination => !seen.has(combination)).length
    )
    const most = Math.max(...news)
    if (!most) return added
    const { answers, view, hand, shows } = all[news.indexOf(most)]
    for (const combination of shows) seen.add(combination)
    const name = hand ? `${title(answers)}: ${hand}` : title(answers)
    const isTaken = added.some(other => other.name === name)
    added.push({
      name: isTaken ? `${name}, the deck ${answers.deck}` : name,
      ask: `You ${answers.you}.`,
      view,
      doing: hand ? HANDS[hand].steps(view) : undefined
    })
  }
}
