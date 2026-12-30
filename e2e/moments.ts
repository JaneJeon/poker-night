// Plays one hand by the rules and keeps what one person would be sent at every moment that matters. The stills (moments.spec.ts) and the words (test/page.test.ts) are made from these.
// The pictures of all of them together are the quickest way to see whether the table says what it should.
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { missing } from './situations/index.ts'
const rng = (seed: number) => (n: number) => {
  seed = (seed * 48271) % 2147483647
  return seed % n
}
export interface Moment {
  name: string
  ask: string
  view: unknown
  path?: string // where it is, if not in a room
  keep?: Record<string, string> // what the browser has written down
  gone?: boolean // a room that isn't there
  doing?: Step[] // what your own hand is doing, which nobody else at the table knows of
  situationHand?: string // the named hand action covered by a generated moment
}
// `which` counts from the left, and from the right if it's negative.
export type Step = [
  what: 'tap' | 'carry' | 'press' | 'lift' | 'lay',
  selector: string,
  which?: number
]
const out: Moment[] = []
const names: Record<string, string> = {
  me: 'Ann',
  mom: 'Mom',
  dad: 'Dad',
  sis: 'Sis'
}
const on = () => true
let t = E.newTable()
const keep = (
  name: string,
  ask: string,
  extra: Record<string, unknown> = {},
  viewer = 'me'
) => {
  const v = structuredClone(E.view(t, viewer, on))
  const h = t.hand
  out.push({
    name,
    ask,
    view: {
      ...v,
      me: viewer,
      was: null,
      skipIn: {},
      deal:
        (E.playing(t) ? !!h!.due : t.players.length > 1) && t.dealer === viewer,
      ...extra
    }
  })
}
const fresh = (who = ['me', 'mom', 'dad', 'sis']) => {
  t = E.newTable()
  for (const p of who) E.sit(t, p, names[p])
  t.dealer = 'dad'
}
const run = (seed: number, dealer = 'dad') => {
  t.dealer = dealer
  E.deal(
    t,
    rng(seed),
    0,
    dealer,
    t.players.map(p => p.id)
  )
}
const show = (but: string[] = []) => {
  for (const s of t.hand!.seats)
    if (!but.includes(s.id) && !s.pick) E.pick(t, s.id, s.down.slice(0, 2))
}
const act = (m: E.Move) => E.act(t, t.hand!.seats[t.hand!.turn].id, m)
const turn = () => t.hand!.seats[t.hand!.turn]?.id
const until = (
  id: string,
  m: (o: E.Options) => E.Move = o => (o.check ? { k: 'check' } : { k: 'call' })
) => {
  for (let i = 0; i < 9 && turn() && turn() !== id; i++)
    act(m(E.options(t, turn())!))
}
const finish = () => {
  for (let i = 0; i < 40 && E.playing(t); i++)
    if (t.hand!.due) E.nextCard(t)
    else act(E.options(t, turn())!.check ? { k: 'check' } : { k: 'call' })
}
// a deal where somebody else shows the highest cards and starts, so that it takes a while before it's your turn
const seedWhere = (f: () => boolean, set: (seed: number) => void) => {
  for (let s = 7; s < 4000; s++) {
    set(s)
    if (f()) return s
  }
  throw new Error('no such deal')
}

fresh()
keep('Before the first hand', 'You wait: Dad has the deck.')
fresh()
keep('Before the first hand, you have the deck', 'Deal.', {
  dealer: 'me',
  deal: true
})
fresh()
run(11)
keep('Choose two to show', 'Pick two.')
show(['me', 'mom'])
E.pick(t, 'me', t.hand!.seats.find(s => s.id === 'me')!.down.slice(0, 2))
keep('You have chosen, Mom hasn’t', 'Wait for Mom.')
E.pick(t, 'mom', t.hand!.seats.find(s => s.id === 'mom')!.down.slice(0, 2))
keep('Everyone’s two are up', 'Wait for Dad to deal.')
// Mom starts round 1, and once Sis has folded you start round 2.
const momThenYouStart = () => {
  if (turn() !== 'mom') return false
  const round1 = structuredClone(t)
  while (turn()) act({ k: turn() === 'sis' ? 'fold' : 'check' })
  E.nextCard(t)
  const youStart = turn() === 'me'
  t = round1
  return youStart
}
const s1 = seedWhere(momThenYouStart, s => {
  fresh()
  run(s)
  show()
  E.nextCard(t)
})
keep('Round 1, Mom starts', 'Wait for Mom.')
act({ k: 'raise', to: 4 })
keep('Mom has bet 4', 'You’ll owe 4. Wait for Dad.')
until('me')
keep('Your turn, 4 to call', 'Fold, call or raise.')
act({ k: 'raise', to: 12 })
keep('You raised to 12', 'Mom and the others have to answer.')
until('sis')
keep('Two have called, Sis hasn’t', 'Wait for Sis.')
act({ k: 'fold' })
keep('Round 1 is over', 'Wait for Dad to deal.')
E.nextCard(t)
until('me')
keep('Round 2, your turn, nobody has bet', 'Fold, check, bet or go all in.')
if (turn() === 'me') act({ k: 'check' })
while (turn() && turn() !== 'mom') act({ k: 'check' })
if (turn()) act({ k: 'raise', to: 137 })
until('me')
if (turn() === 'me') keep('Mom has bet 137', 'Call 137?')
finish()
keep('The end, cards compared', 'Read who won and with what.')
fresh()
run(s1)
show()
E.nextCard(t)
act({ k: 'raise', to: 3 })
while (E.playing(t)) act({ k: 'fold' })
keep('Everyone else folded', 'Mom won. Next hand?')
fresh()
run(s1, 'me')
show()
E.nextCard(t)
until('me')
keep('You deal and it’s your turn', 'Check or bet.')
fresh()
{
  const p = E.player(t, 'me')
  const q = E.player(t, 'sis')
  q.has = E.plus(q.has, [0, 0, 20])
  p.has = E.plus(p.has, [0, 0, 20], -1)
  p.has = E.plus(p.has, [0, 2, 0])
  q.has = E.plus(q.has, [0, 2, 0], -1)
  for (const x of [p, q]) x.chips = E.worth(x.has)
}
run(s1)
{
  const p = E.player(t, 'me')
  const q = E.player(t, 'sis')
  q.has = E.plus(q.has, [0, 0, p.has[2]])
  p.has = E.plus(p.has, [0, 0, p.has[2]], -1)
  for (const x of [p, q]) x.chips = E.worth(x.has)
}
show()
E.nextCard(t)
if (turn() === 'mom') act({ k: 'raise', to: 4 })
until('me')
keep('4 to call and no whites', 'A red in, six back.')
fresh()
run(s1)
show()
E.nextCard(t)
act({ k: 'raise', to: 4 })
until('me')
act({ k: 'call' })
while (turn()) act({ k: 'call' })
E.nextCard(t)
while (turn() && E.options(t, turn())) {
  const o = E.options(t, turn())!
  act(o.max ? { k: 'raise', to: o.max } : { k: 'call' })
}
keep('Everybody is all in', 'All cards are open. Dad deals the last one.')
finish()
keep('Three are out of chips', 'One person has everything.')
const winner = t.players.find(p => p.chips > 0)!.id
keep('You have won every chip', 'Lend some chips, or start over.', {}, winner)
E.stackWinnings(t, winner)
keep(
  'You have stacked every chip',
  'Lend some chips, or start over.',
  {},
  winner
)
const lendingMoments = out.splice(-2)
fresh()
{
  const p = E.player(t, 'sis')
  const q = E.player(t, 'dad')
  q.has = E.plus(q.has, p.has)
  p.has = [0, 0, 0]
  for (const x of [p, q]) x.chips = E.worth(x.has)
}
run(s1)
show()
E.nextCard(t)
keep('Sis is out of chips', 'Lend her some, or play on.')
fresh(['me', 'mom'])
run(s1)
show()
E.nextCard(t)
until('me')
keep('Only two of you', 'Your turn.')
// the same trouble a round later, when all in is there as well
fresh()
run(s1)
show()
E.nextCard(t)
while (turn()) act({ k: 'check' })
E.nextCard(t)
{
  const p = E.player(t, 'me')
  const q = E.player(t, 'sis')
  const w: E.Chips = [0, 0, p.has[2] - 3]
  q.has = E.plus(q.has, w)
  p.has = E.plus(p.has, w, -1)
  for (const x of [p, q]) x.chips = E.worth(x.has)
}
if (turn() === 'me') act({ k: 'check' })
act({ k: 'raise', to: 6 })
until('me')
keep('6 to call and 3 whites', 'Exchange a red first, or go all in.')
while (turn()) act(E.options(t, turn())!.check ? { k: 'check' } : { k: 'fold' })
// long names, a lot of money and the deck with somebody else: whatever fits here fits
fresh()
t.players[1].name = '할아버지할머니'
t.players[2].name = 'Grandma Soonja'
t.players[3].name = 'Maximiliana'
{
  const [p, q] = [E.player(t, 'dad'), E.player(t, 'mom')]
  const w: E.Chips = [3, 7, 8]
  p.has = E.plus(p.has, w)
  q.has = E.plus(q.has, w, -1)
  for (const x of [p, q]) x.chips = E.worth(x.has)
}
run(s1)
show()
E.nextCard(t)
if (turn() === 'mom') act({ k: 'raise', to: 3 })
until('me')
keep('Long names, and one of them is rich', 'Call or raise.')
act({ k: 'call' })
while (E.playing(t)) {
  if (t.hand!.due) E.nextCard(t)
  else {
    const o = E.options(t, turn())!
    act(
      o.check && o.max && t.hand!.street === 3
        ? { k: 'raise', to: Math.min(o.max, 15) }
        : o.check
          ? { k: 'check' }
          : { k: 'call' }
    )
  }
}
keep('The end, with long names', 'Who won what?')
fresh()
run(s1)
show()
for (let i = 0; i < 3; i++) {
  E.nextCard(t)
  while (turn() && (i < 2 || turn() !== 'me'))
    act(
      i === 2 && E.options(t, turn())!.check && t.hand!.high === 0
        ? { k: 'raise', to: 28 }
        : E.options(t, turn())!.check
          ? { k: 'check' }
          : { k: 'call' }
    )
}
keep('The last round, 28 to call', 'Look at the new card, then decide.')
// Arriving: a room before the first hand, from the inside and before you have a place, and the title screen.
const outside = (
  name: string,
  ask: string,
  extra: Record<string, unknown> = {}
) => {
  const view = structuredClone(E.view(t, null, on))
  out.push({
    name,
    ask,
    view: { ...view, me: null, was: null, skipIn: {}, deal: false, ...extra }
  })
}
const title = (
  name: string,
  ask: string,
  known: { key: string; who: string[]; over?: boolean }[]
) => {
  const rooms = known.map((room, i) => ({ ...room, at: 1e12 - i }))
  out.push({
    name,
    ask,
    path: '/',
    keep: { rooms: JSON.stringify(rooms) },
    view: null
  })
}
const sealed = (name: string, ask: string, nets: Record<string, number>) => {
  const rows = Object.entries(nets).map(([name, net]) => ({ name, net }))
  out.push({
    name,
    ask,
    view: { v: 1, sealed: rows, me: null, players: [], hand: null, skipIn: {} }
  })
}
const press = (what: string) => {
  out.at(-1)!.doing = [['tap', what]]
}
const without = (...away: string[]) =>
  t.players.map(p => ({ ...p, on: !away.includes(p.id) }))
const firstRound = (people: string[]) => {
  fresh(people)
  run(s1)
  show()
  E.nextCard(t)
}

fresh(['me'])
keep('Alone in a new room', 'Send the link.', { deal: false, dealer: 'me' })

fresh(['me', 'mom'])
keep(
  'Two of four there, you have the deck',
  'Deal, or send the link to more people.',
  { dealer: 'me', deal: true }
)

fresh(['mom', 'me', 'dad'])
keep('Three of four there, Mom has the deck', 'Wait, or send the link.', {
  dealer: 'mom'
})

fresh([])
outside('A new room before you sit down', 'Type your name.', { dealer: null })

fresh(['mom', 'dad'])
outside('A link before you sit down', 'Type your name.', { dealer: 'mom' })
outside(
  'The same link, and Dad was here before but isn’t now',
  'Are you Dad?',
  { dealer: 'mom', players: without('dad') }
)

fresh(['mom', 'dad', 'sis'])
outside(
  'The same link, and two people aren’t here right now',
  'Which one are you?',
  { dealer: 'mom', players: without('dad', 'sis') }
)

fresh(['me', 'mom', 'dad', 'sis'])
t.players[0].name = 'Grandma Soonja'
outside('A full room, seen from outside', 'It’s full.', { dealer: 'mom' })

firstRound(['me', 'mom', 'dad'])
outside(
  'A link in the middle of a hand',
  'Type your name, play from the next hand on.'
)

firstRound(['me', 'mom', 'dad'])
finish()
keep(
  'Between hands with a free place, and Dad is away',
  'Next hand. The link is in the corner.',
  { players: without('dad') }
)

title('The title screen, first time', 'New room.', [])
title('The title screen, back again', 'Back to the same room.', [
  { key: 'a', who: ['Mom', 'Dad'] }
])
title('The title screen, three rooms and long names', 'Back to one of them.', [
  { key: 'a', who: ['할아버지할머니', 'Grandma Soonja', 'Maximiliana'] },
  { key: 'b', who: ['엄마', '아빠'] },
  { key: 'c', who: [] }
])

firstRound(['me', 'mom', 'dad', 'sis'])
until('me')
keep(
  'The room is open while it’s your turn',
  'Look, and still be able to call.'
)
press('.strip .icon-button')
keep('Leaving while you hold cards', 'Fold and leave, or stay.', {
  needed: true
})
press('.strip .icon-button')

fresh(['me', 'mom', 'dad', 'sis'])
keep(
  'Dad is away from a full table, and somebody touches his name',
  'Free his place.',
  { dealer: 'me', players: without('dad') }
)
press('.rival h2 button')

fresh(['me', 'mom', 'dad', 'sis'])
t.players[1].name = '엄마'
Object.assign(E.player(t, 'dad'), { has: [0, 0, 0], chips: 0 })
Object.assign(E.player(t, 'mom'), { has: [8, 16, 40], chips: 600 })
E.lend(t, 'mom', 'dad', [1, 5, 0])
keep(
  'The room is open, and Dad has borrowed from Mom',
  'See how everybody stands.'
)
press('.strip .icon-button')

out.push({
  name: 'A link to a room that isn’t there any more',
  ask: 'Make a new one.',
  gone: true,
  view: null
})
sealed('A room that is over', 'See how it ended, and play again.', {
  할아버지할머니: 912,
  Maximiliana: -12,
  'Grandma Soonja': -300,
  엄마: -300,
  Kate: -300
})
title(
  'The title screen, and one of the rooms is over',
  'Back to the one that isn’t.',
  [
    { key: 'a', who: ['Mom', 'Dad'] },
    { key: 'b', who: ['아빠', 'Sis', 'Kate'], over: true }
  ]
)

// what your own hand is doing, which nobody else at the table knows of
const doing = (name: string, ask: string, moment: string, steps: Step[]) =>
  out.push({ ...out.find(m => m.name === moment)!, name, ask, doing: steps })
const card = '.fan [data-do=mark]'
const whites = '.purse .slot[data-arg=w]'
doing('One of your four is picked', 'Pick one more.', 'Choose two to show', [
  ['tap', card, 1]
])
doing(
  'Two of your four are picked',
  'Show them, or put one back.',
  'Choose two to show',
  [
    ['tap', card, 0],
    ['tap', card, 0]
  ]
)
doing(
  'A card is in your fingers',
  'Let go over an empty place.',
  'Choose two to show',
  [['carry', card, 2]]
)
doing(
  'Chips are in your fingers',
  'Let go over the pile, or in front of you.',
  'Your turn, 4 to call',
  [['carry', whites, -1]]
)
doing(
  'Chips are laid out in front of you',
  'Raise, or take them back.',
  'Your turn, 4 to call',
  [['tap', whites, -1]]
)

out.push(...lendingMoments)

export { out as moments }

// The old browser-only moments from #49: the new browser cannot see cards
// that were dealt to the old one. Use the room's real claim and view logic.
function reclaimedMoments(): Moment[] {
  const room = new Room(undefined, 1e9)
  for (const id of ['me', 'mom', 'dad', 'sis']) {
    E.sit(room.t, id, names[id])
    room.playerOf[id] = id
    room.heard[`${id} line`] = room.now
  }
  E.deal(room.t, rng(11), room.now, 'dad', Object.keys(room.playerOf))
  const h = room.t.hand!
  const pick = (id: string) =>
    room.take(id, {
      t: 'pick',
      no: h.no,
      cards: h.seats.find(seat => seat.id === id)!.down.slice(0, 2)
    })
  const claim = (from: string, to: string) => {
    delete room.heard[`${from} line`]
    room.take(to, { t: 'claim', id: 'me' })
    room.heard[`${to} line`] = room.now
  }
  pick('mom') // also records the tokens that received the four cards
  claim('me', 'new')
  const four = structuredClone(room.view('new'))
  claim('new', 'me')
  for (const id of ['me', 'dad', 'sis']) pick(id)
  for (let round = 1; round <= 2; round++) {
    room.take('dad', { t: 'deal', v: room.t.v })
    while (!h.due)
      room.take(h.seats[h.turn].id, {
        t: 'act',
        no: h.no,
        n: h.n,
        move: { k: 'check' }
      })
  }
  claim('me', 'new')
  room.take('dad', { t: 'deal', v: room.t.v })
  while (h.seats[h.turn]?.id !== 'me')
    room.take(h.seats[h.turn].id, {
      t: 'act',
      no: h.no,
      n: h.n,
      move: { k: 'check' }
    })
  return [
    {
      name: 'Your four cards were dealt to another browser',
      ask: 'Wait for the next hand.',
      view: four
    },
    {
      name: 'Two of your hidden cards were dealt to another browser',
      ask: 'Check or bet, and look at the third.',
      view: structuredClone(room.view('new'))
    }
  ]
}

// Only the stills and the coverage test need the generated moments. Other
// browser tests and the word snapshots still use the hand-picked moments.
export const browserMoments = [...out, ...reclaimedMoments()]
export function everyMoment() {
  return [...browserMoments, ...missing(browserMoments)]
}

export function layoutMoments(all: Moment[], device: string, lang: string) {
  return all
    .map((moment, index) => ({
      moment,
      index,
      generated: index >= browserMoments.length
    }))
    .filter(({ moment, generated }) => {
      // Both table layouts see every generated moment, alternating languages.
      // Authored moments still exercise both languages on both layouts.
      // Use the name so inserting a moment does not change the other languages.
      const parity = [...moment.name].reduce(
        (sum, character) => sum + character.codePointAt(0)!,
        0
      )
      const language = (parity + Number(device === 'laptop')) % 2 ? 'ko' : 'en'
      return !generated || lang === language
    })
}
