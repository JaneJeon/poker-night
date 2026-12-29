// The game itself. No network and no clock in here, so every rule can be tested on its own.
//
// Chips are real things here, and nothing makes any. They lie in somebody's stacks or in the pile in the middle, and they only
// move from one of those places to another. 1 red = 10 whites and 1 black = 5 reds, and whoever wants to change needs somebody,
// or the pile, that has the other colour. New chips come out of the case only when somebody sits down, and they
// go back into it only when somebody's place is given to somebody else.
//
// A card is 0..51. card >> 2 is the rank (0 = two, 12 = ace). card & 3 is the suit, numbered
// weakest to strongest in the Korean order: 0 club, 1 heart, 2 diamond, 3 spade.

import {
  SWAPS,
  gives,
  exchangeChoices,
  type ExchangeQuote
} from './exchange.ts'
export { SWAPS } from './exchange.ts'
import {
  addStacks,
  checkedSource,
  chooseExchangeStacks,
  chooseStacks,
  packed,
  removeStacks,
  resizeStacks,
  stackLayout,
  unknownColumns,
  type StackLayout,
  type StackSource,
  type StackTake
} from './stack-layout.ts'

export const ANTE = 1
export const OPEN_CAP = 4 // most you can open with in the first round of betting; raises can be any size
export const STACK = 300 // one starting stack: see test/stack.ts for where this comes from
export const MAX_PLAYERS = 4

export type Chips = [number, number, number] // blacks, reds, whites
export const CASE: Chips = [4, 8, 20] // what everyone starts with: 300
export const NONE: Chips = [0, 0, 0]
export const worth = (c: Chips) => c[0] * 50 + c[1] * 10 + c[2]
export const plus = (a: Chips, b: Chips, k = 1): Chips => [
  a[0] + k * b[0],
  a[1] + k * b[1],
  a[2] + k * b[2]
]
// Counts out an exact amount from the chips someone has, biggest first. Null when they'd need change for it.
export function exact(has: Chips, n: number, black = true): Chips | null {
  const k = black ? Math.min(has[0], Math.floor(n / 50)) : 0
  const r = Math.min(has[1], Math.floor((n - k * 50) / 10))
  const w = n - k * 50 - r * 10
  return w <= has[2] ? [k, r, w] : null
}
export interface Player {
  id: string
  name: string
  chips: number
  has: Chips
  columns?: StackLayout // counts in each physical stack, apart from winnings still in a heap
  lent?: number
} // lent: what they've given to others, less what they've been given
export interface Last {
  k: 'fold' | 'check' | 'call' | 'bet' | 'raise'
  n: number
  allin: boolean
}
export interface Seat {
  id: string
  down: number[]
  up: number[]
  pick: number[] | null
  folded: boolean
  acted: boolean
  bet: number
  paid: number
  last: Last | null
  put?: Chips // net chips paid this round, or the reserved visible mix of that bet
  gone?: boolean // the others went on without them, and they haven't decided anything since
}
export interface Best {
  cat: number
  ranks: number[]
  run: '' | 'top' | 'wheel'
  cards: number[]
  score: number
}
export interface Pot {
  n: number
  who: string[]
  win: string
}
// Chips nobody matched, back to whoever put them in. swaps: what had to be changed with the middle to count them out.
export interface Back {
  id: string
  n: number
  c: Chips
  swaps: Over['swaps']
}
export interface Over {
  win: string // who won the main pot. They deal next
  pots: Pot[]
  gain: Record<string, number>
  got: Record<string, Chips> // what each winner got out of the middle, as an amount and in chips
  stacked?: string[] // whose won heap is now in their stacks; gain and got still describe the result
  back: { id: string; n: number; c: Chips } | null // chips nobody matched in the last round of betting, back to whoever put them in
  swaps: { who: string; give: Chips; get: Chips }[] // changed with the middle so that it could be counted out: what they gave, what they got for it
  best: Record<string, Best>
  shown: string[]
  showdown: boolean // false: everybody else folded, and nothing was shown
  bySuit: boolean // two hands were identical, so the suit decided the main pot
}
export interface Hand {
  no: number
  seats: Seat[]
  deck: number[]
  pot: Chips
  lead: number
  street: 0 | 1 | 2 | 3 // 0 = choosing two cards to show, then the three betting rounds
  first: number // where this round's deal started
  turn: number
  high: number
  over: Over | null
  n: number // decisions made so far, so a late double-tap can be told apart from a new one
  due?: boolean // the betting is done, and everyone is waiting for the dealer to deal the next card
  faceUp?: boolean // nobody can bet any more, so all cards lie open and the last one comes face up
  by?: string | null // whose bet it is that the others have to match
  changed: { id: string; change: Change }[] // who had no white for this hand, and what was changed for them
  did?: Last & {
    id: string
    bet: number
    c: Chips
    back: Chips
    source?: StackTake
  } // the latest decision, which a new round would otherwise wipe away
  back?: Back | null // chips nobody matched, given back when this round's betting ended
}
// The latest thing somebody did apart from the betting. swap: `who` gave c to `to` and got back. lend: `who` gave c to `to`.
export interface News {
  n: number
  k: string
  who: string
  to?: string
  c?: Chips
  back?: Chips
  source?: StackTake
  recipientSource?: StackTake
}
// Somebody whose place was given to somebody else. Their chips are back in the case, and exactly those come out again if they sit down again:
// nobody takes 300 out of the case twice in one room.
export interface PutAway {
  name: string
  has: Chips
  lent: number
}
export interface Loan {
  from: string
  to: string
  n: number
} // names
export interface Table {
  v: number
  players: Player[]
  dealer: string | null
  hands: number
  hand: Hand | null
  news: News | null
  no: number // counts every hand ever dealt, so two hands never share a number
  at: number // when the last hand was dealt
  putAway: PutAway[]
  loans: Loan[]
  // Each player’s accepted exchange count and latest quote ID (empty after a primitive swap).
  exchanges?: Record<string, { seq: number; id: string }>
}
export type Rng = (below: number) => number
export type Move =
  | { k: 'fold' }
  | { k: 'check' }
  | { k: 'call'; c?: Chips; source?: StackSource }
  | { k: 'raise'; to: number; c?: Chips; source?: StackSource }

export class Nope extends Error {}
const must = (ok: unknown, why: string) => {
  if (!ok) throw new Nope(why)
}

// ---------------------------------------------------------------- hand ranking

const HIGH = 0
const PAIR = 1
const TWO = 2
const TRIPS = 3
const STRAIGHT = 4
const FLUSH = 5
const FULL = 6
const QUADS = 7
const SFLUSH = 8

// Ranks 1 to 5 cards. Straights and flushes need all five. The score is one comparable number:
// category, then up to five ranks, then the suit of the leading card. Suits decide only when
// everything else is equal, so no two hands ever tie. A-2-3-4-5 is the lowest straight.
export function rank(cards: number[]): Best {
  const count = new Array<number>(13).fill(0)
  for (const c of cards) count[c >> 2]++
  const ranks: number[] = []
  for (let n = 4; n > 0; n--)
    for (let i = 12; i >= 0; i--) if (count[i] === n) ranks.push(i)
  const [a, b] = [count[ranks[0]], ranks.length > 1 ? count[ranks[1]] : 0]
  let cat =
    a === 4
      ? QUADS
      : a === 3
        ? b >= 2
          ? FULL
          : TRIPS
        : a === 2
          ? b === 2
            ? TWO
            : PAIR
          : HIGH
  let run: Best['run'] = ''
  let digits = ranks
  if (ranks.length === 5) {
    const wheel = ranks[0] === 12 && ranks[1] === 3
    const straight = wheel || ranks[0] - ranks[4] === 4
    const flush = cards.every(c => (c & 3) === (cards[0] & 3))
    if (straight) {
      run = wheel ? 'wheel' : ranks[0] === 12 ? 'top' : ''
      digits = [wheel ? 3 : ranks[0]]
    }
    if (straight || flush)
      cat = straight && flush ? SFLUSH : flush ? FLUSH : STRAIGHT
  }
  let score = cat
  for (let i = 0; i < 5; i++) score = score * 16 + (digits[i] ?? 0)
  let suit = 0
  for (const c of cards)
    if (c >> 2 === digits[0] && (c & 3) > suit) suit = c & 3
  return { cat, ranks, run, cards, score: score * 4 + suit }
}

// Best five out of up to seven.
export function best(cards: number[]): Best {
  if (cards.length <= 5) return rank(cards)
  let top: Best | null = null
  const pickFive = (from: number, five: number[]) => {
    if (five.length === 5) {
      const b = rank(five)
      if (!top || b.score > top.score) top = b
      return
    }
    for (let i = from; i <= cards.length - (5 - five.length); i++)
      pickFive(i + 1, [...five, cards[i]])
  }
  pickFive(0, [])
  return top!
}

// ---------------------------------------------------------------- table

export const newTable = (): Table => ({
  v: 1,
  players: [],
  dealer: null,
  hands: 0,
  no: 0,
  hand: null,
  news: null,
  at: 0,
  putAway: [],
  loans: []
})

export const player = (t: Table, id: string) => {
  const p = t.players.find(p => p.id === id)
  must(p, 'gone')
  return p!
}
export const columnsOf = (t: Table, id: string): StackLayout =>
  stackLayout(stacks(t, id), player(t, id).columns)

const give = (t: Table, p: Player, c: Chips, k = 1, take?: StackTake) => {
  if (k < 0 && !theirs(stacks(t, p.id), c)) stackWinnings(t, p.id)
  const layout = columnsOf(t, p.id)
  p.columns =
    k < 0
      ? removeStacks(layout, take ?? chooseStacks(layout, c)!)
      : addStacks(layout, c)
  p.has = plus(p.has, c, k)
  p.chips = worth(p.has)
}
export const playing = (t: Table) => !!t.hand && !t.hand.over
const say = (t: Table, k: string, who: string, more: Partial<News> = {}) => {
  t.news = { n: (t.news?.n ?? 0) + 1, k, who, ...more }
}

// Before the next deal, a winner may put away their own heap. The result of the hand stays the same.
export function stackWinnings(t: Table, id: string) {
  const over = t.hand?.over
  must(over?.gain[id], 'late')
  if (!over!.stacked?.includes(id)) {
    ;(over!.stacked ??= []).push(id)
    const p = player(t, id)
    p.columns = packed(p.has)
  }
}
// A person's own stacks are distinct from the heap they just won. A room kept before stacking was recorded may already have moved those chips.
export function stacks(t: Table, id: string): Chips {
  const has = player(t, id).has
  const over = t.hand?.over
  const got = over?.got?.[id]
  return got && !over.stacked?.includes(id) && theirs(has, got)
    ? plus(has, got, -1)
    : has
}

// The places chips can lie: the pile while a hand is on ('pot'), and everybody's stacks.
const places = (t: Table) => [
  ...(playing(t) ? ['pot'] : []),
  ...t.players.map(p => p.id)
]
const lies = (t: Table, at: string) =>
  at === 'pot' ? t.hand!.pot : player(t, at).has
const lay = (t: Table, at: string, c: Chips, k = 1, take?: StackTake) => {
  if (at === 'pot') t.hand!.pot = plus(t.hand!.pot, c, k)
  else give(t, player(t, at), c, k, take)
}
const trade = (
  t: Table,
  a: string,
  b: string,
  gives: Chips,
  gets: Chips,
  take?: StackTake,
  recipientTake?: StackTake
) => {
  lay(t, a, gives, -1, take)
  lay(t, b, gives)
  lay(t, b, gets, -1, recipientTake)
  lay(t, a, gets)
}
// Every chip on the table, wherever it lies.
export const total = (t: Table) =>
  places(t).reduce((c, at) => plus(c, lies(t, at)), NONE)
const small = (c: Chips) => c[1] * 10 + c[2]

// A starting stack out of the case, or what they got up with. If the table has run short of small chips (somebody left with nearly
// everything), it's the same amount with fewer blacks in it, so that everybody can go on changing.
export function sit(t: Table, id: string, name: string) {
  must(t.players.length < MAX_PLAYERS, 'full')
  const before = t.putAway.find(p => p.name === name)
  const takes = before?.has ?? CASE
  const wanted = (t.players.length + 1) * small(CASE)
  const missing = wanted - small(total(t)) - small(takes)
  const fewer = Math.min(takes[0], Math.max(0, Math.ceil(missing / 50)))
  const has = plus(takes, [-1, 4, 10], fewer)
  t.players.push({
    id,
    name,
    chips: worth(has),
    has,
    columns: packed(has),
    lent: before?.lent ?? 0
  })
  t.putAway = t.putAway.filter(p => p !== before)
  say(t, 'sat', id)
}
// Their chips go back into the case. First they change their small ones for big ones with the others, as far as those have any: the small
// ones are needed here.
export function leave(t: Table, id: string) {
  must(!playing(t) || !t.hand!.seats.some(s => s.id === id), 'busy')
  const p = player(t, id)
  const at = t.players.indexOf(p)
  const others = places(t).filter(q => q !== id)
  for (const q of others)
    for (let c; lies(t, q)[0] && (c = gives(p.has, 0));)
      trade(t, id, q, c, [1, 0, 0])
  for (const q of others)
    while (lies(t, q)[1] && p.has[2] >= 10)
      trade(t, id, q, [0, 0, 10], [0, 1, 0])
  t.players.splice(at, 1)
  t.putAway.push({ name: p.name, has: p.has, lent: p.lent ?? 0 })
  if (t.dealer === id) t.dealer = t.players[at % t.players.length]?.id ?? null // passes clockwise
  if (t.hand?.seats.some(s => s.id === id)) t.hand = null
}
// Whoever has no chips left can only be given some by somebody else, and the score remembers. Not by somebody who is still in a hand:
// what they have on the table is what they play for.
export function lend(
  t: Table,
  from: string,
  to: string,
  c: Chips,
  fromWon = false,
  source?: StackSource
) {
  const a = player(t, from)
  const b = player(t, to)
  const busy = (id: string) =>
    playing(t) && live(t.hand!).some(s => s.id === id)
  must(from !== to && !b.chips && !busy(from) && !busy(to), 'busy')
  must(theirs(a.has, c) && worth(c) > 0 && worth(c) < a.chips, 'bad')
  const stack =
    (fromWon && !t.hand?.over?.stacked?.includes(from)) ||
    !theirs(stacks(t, from), c)
  const take = checkedSource(
    stack ? packed(a.has) : columnsOf(t, from),
    c,
    source
  )
  must(take, 'late')
  if (stack) stackWinnings(t, from)
  give(t, a, c, -1, take!)
  give(t, b, c)
  a.lent = (a.lent ?? 0) + worth(c)
  b.lent = (b.lent ?? 0) - worth(c)
  const earlier = t.loans.find(l => l.from === a.name && l.to === b.name)
  if (earlier) earlier.n += worth(c)
  else t.loans.push({ from: a.name, to: b.name, n: worth(c) })
  say(t, 'lend', from, { to, c })
}
// A hand nobody came back to: everyone takes back what they put in.
export function abandon(t: Table) {
  if (playing(t)) {
    const h = t.hand!
    for (const s of h.seats) count(t, s.id, s.paid)
  }
  t.hand = null
}
// One line for everybody who took chips out of the case, here or not: what they have, and how far they're up or down with what they've
// lent. What they have in the pile is still counted as theirs until somebody wins it, so the lines always add up to nothing.
export function paper(t: Table) {
  const inPile = (id: string) =>
    (playing(t) && t.hand!.seats.find(s => s.id === id)?.paid) || 0
  const line = (name: string, id: string | null, chips: number, lent = 0) => ({
    name,
    id,
    chips,
    net: chips + lent - STACK
  })
  return [
    ...t.players.map(p => line(p.name, p.id, p.chips + inPile(p.id), p.lent)),
    ...t.putAway.map(p => line(p.name, null, worth(p.has), p.lent))
  ]
}
// How it ended for everybody. A hand that was still open is given back first.
export function settle(t: Table) {
  abandon(t)
  return paper(t).map(({ name, net }) => ({ name, net }))
}

// ---------------------------------------------------------------- one hand

const chipsOf = (t: Table, s: Seat) => player(t, s.id).chips
const live = (h: Hand) => h.seats.filter(s => !s.folded)

function pay(
  t: Table,
  s: Seat,
  c: Chips,
  back = NONE,
  source?: StackSource
): StackTake {
  const n = worth(c) - worth(back)
  const take = checkedSource(columnsOf(t, s.id), c, source)
  must(take, 'late')
  trade(t, s.id, 'pot', c, back, take!)
  s.put = plus(plus(s.put ?? NONE, c), back, -1)
  s.bet += n
  s.paid += n
  return take!
}
const theirs = (has: Chips, c: Chips) =>
  Array.isArray(c) &&
  c.length === 3 &&
  c.every((n, i) => Number.isInteger(n) && n >= 0 && n <= has[i])

// ---- changing
// Any two people can change, or somebody and the pile. Nobody is worth more or less after it.
export interface Change {
  k: number
  who: string
  give: Chips
  get: Chips
  fromBets?: true
  canQuote?: false
} // which of SWAPS, with whom ('pot' or a player), what goes over and what comes back
// In round 1 no black goes into the pile, so there a person has to change it. Only if nobody at the table can, it may.
const barred = (t: Table, id: string) =>
  t.hand!.street < 2 && t.players.some(q => q.id !== id && gives(q.has, 0))
// What lies in the middle and isn't somebody's bet of this round. Bets stand on their owner's side until the next card, and nobody
// takes change out of another person's bet.
export function splitBets(
  h: { pot: Chips; seats: readonly Pick<Seat, 'id' | 'bet' | 'put'>[] },
  pot = h.pot
) {
  let left = pot
  let complete = true
  const side: Record<string, Chips> = {}
  for (const s of h.seats)
    if (s.bet > 0) {
      const p = s.put ?? NONE
      const lies = p.every((n, i) => n >= 0 && n <= left[i])
      const own = lies && worth(p) === s.bet ? p : exact(left, s.bet)
      if (own) {
        side[s.id] = own
        left = plus(left, own, -1)
      } else complete = false
    }
  return { left, complete, side }
}

// A loose-heap exchange changes only the unallocated chips. Keep the actual
// paid mixes as they lay, even if the incoming chips make an older put fit again.
function keepPaidBets(h: Hand, side: Record<string, Chips>) {
  for (const s of h.seats) if (side[s.id]) s.put = side[s.id]
}
function offer(t: Table, id: string, k: number, who: string): Change | null {
  const [give] = SWAPS[k]
  const pile = who === 'pot'
  if (who === id || !theirs(player(t, id).has, give) || (pile && !playing(t)))
    return null
  if (pile && !k && barred(t, id)) return null
  // Only when nobody else at the table could change it are the bets touched as well. Otherwise somebody would be stuck.
  const nobodyElse =
    pile && !t.players.some(q => q.id !== id && gives(q.has, k))
  const paid = pile ? splitBets(t.hand!) : null
  // A partial allocation still contains chips belonging to paid bets. It cannot
  // authorize ordinary loose change, even if those chips could make the amount.
  const get = paid
    ? paid.complete
      ? gives(paid.left, k)
      : null
    : gives(stacks(t, who), k)
  if (get) return { k, who, give, get }
  const fromBets = nobodyElse ? gives(t.hand!.pot, k) : null
  return (
    fromBets && {
      k,
      who,
      give,
      get: fromBets,
      fromBets: true,
      ...(!betsFit(t.hand!, give, fromBets) ? { canQuote: false as const } : {})
    }
  )
}
// Who would change it: the pile if it can, else whoever has the most of what's needed, and whoever is just thinking about a bet last.
export function changer(t: Table, id: string, k: number): Change | null {
  const i = [1, 2, 1, 0][k]
  const busy = (q: Player) =>
    +(playing(t) && t.hand!.seats[t.hand!.turn]?.id === q.id)
  const people = [...t.players]
    .sort(
      (a, b) => busy(a) - busy(b) || stacks(t, b.id)[i] - stacks(t, a.id)[i]
    )
    .map(p => p.id)
  for (const who of ['pot', ...people]) {
    const c = offer(t, id, k, who)
    if (c) return c
  }
  return null
}
// Only a successful exchange chosen by this player advances their count.
export function recordExchange(t: Table, id: string, request = '') {
  t.exchanges ??= {}
  const seq = t.exchanges[id]?.seq ?? 0
  t.exchanges[id] = {
    seq: Math.min(seq + 1, Number.MAX_SAFE_INTEGER),
    id: request
  }
}

export function swap(
  t: Table,
  id: string,
  k: number,
  who?: string,
  fromWon = false,
  source?: StackSource
): Change {
  must(
    Number.isInteger(k) && SWAPS[k] && theirs(player(t, id).has, SWAPS[k][0]),
    'bad'
  )
  const c = who ? offer(t, id, k, who) : changer(t, id, k)
  must(c, 'none')
  const stack =
    (fromWon && !t.hand?.over?.stacked?.includes(id)) ||
    !theirs(stacks(t, id), c!.give)
  const take = checkedSource(
    stack ? packed(player(t, id).has) : columnsOf(t, id),
    c!.give,
    source
  )
  must(take, 'late')
  const paid = c!.who === 'pot' && !c!.fromBets ? splitBets(t.hand!) : null
  if (paid) must(paid.complete && theirs(paid.left, c!.get), 'none')
  if (stack) stackWinnings(t, id)
  if (paid) keepPaidBets(t.hand!, paid.side)
  trade(t, id, c!.who, c!.give, c!.get, take!)
  say(t, 'swap', id, { to: c!.who, c: c!.give, back: c!.get })
  recordExchange(t, id)
  return c!
}

const sameChips = (a: Chips, b: Chips) => a.every((n, i) => n === b[i])
const validMix = (x: unknown): x is Chips =>
  Array.isArray(x) &&
  x.length === 3 &&
  [0, 1, 2].every(i => Number.isSafeInteger(x[i]) && x[i] >= 0)

// A bet-funded exchange must leave every bet representable by the chips in the pot.
const betsFit = (h: Hand, give: Chips, get: Chips) =>
  splitBets(h, plus(plus(h.pot, give), get, -1)).complete

// A quoted exchange is one trade. Recheck the promised mix among the currently legal choices,
// without re-ranking them by the sender's shortage.
export function exchange(
  t: Table,
  id: string,
  quote: ExchangeQuote,
  avoidRecipient?: StackTake
) {
  const { with: who, c: give, back: get, no, fromWon, fromBets } = quote
  must(
    typeof who === 'string' &&
      validMix(give) &&
      validMix(get) &&
      give.filter(n => n > 0).length === 1 &&
      worth(give) > 0 &&
      worth(give) === worth(get) &&
      (fromWon === undefined || fromWon === true) &&
      (fromBets === undefined || fromBets === true) &&
      (!fromBets || who === 'pot') &&
      (!fromWon || !fromBets),
    'bad'
  )
  must(no === (t.hand?.no ?? null), 'late')
  const p = player(t, id)
  must(who !== id, 'none')
  if (fromWon) {
    const got = t.hand?.over?.got?.[id]
    must(
      got && give.reduce((n, c) => n + c, 0) === 1 && theirs(got, give),
      'late'
    )
  }
  const own = fromWon ? p.has : stacks(t, id)
  must(theirs(own, give), 'none')
  const matches = (has: Chips) =>
    exchangeChoices(give, has, own).some(c => sameChips(c.get, get))
  let paid: ReturnType<typeof splitBets> | undefined
  if (who === 'pot') {
    must(playing(t), 'none')
    must(!give[0] || !barred(t, id), 'none')
    const h = t.hand!
    if (fromBets) {
      const k = SWAPS.findIndex(([c]) => sameChips(c, give))
      const offered = k >= 0 ? offer(t, id, k, 'pot') : null
      must(
        offered?.fromBets &&
          sameChips(offered.get, get) &&
          betsFit(h, give, get),
        'none'
      )
    } else {
      paid = splitBets(h)
      must(paid.complete && matches(paid.left), 'none')
    }
  } else must(matches(stacks(t, who)), 'none')
  const stack = fromWon && !t.hand?.over?.stacked?.includes(id)
  const take = checkedSource(
    stack ? packed(p.has) : columnsOf(t, id),
    give,
    quote.source
  )
  must(take, 'late')
  const recipientTake =
    who === 'pot'
      ? undefined
      : chooseExchangeStacks(columnsOf(t, who), get, avoidRecipient)
  must(who === 'pot' || recipientTake, 'none')
  if (fromWon) stackWinnings(t, id)
  if (paid) keepPaidBets(t.hand!, paid.side)
  trade(t, id, who, give, get, take!, recipientTake ?? undefined)
  say(t, 'swap', id, {
    to: who,
    c: give,
    back: get,
    source: take!,
    ...(recipientTake ? { recipientSource: recipientTake } : {})
  })
}

// How somebody can put in exactly n with what they have: with the right chips, or with one that's too big and the change out of
// the pile. If neither works, they have to change one first, and `needs` says which.
export interface Pay {
  c: Chips
  back: Chips
}
export function pays(
  has: Chips,
  n: number,
  pot: Chips,
  black = true
): Pay | null {
  const c = exact(has, n, black)
  if (c) return { c, back: NONE }
  let top: Pay | null = null
  for (let k = 0; k <= (black ? has[0] : 0); k++)
    for (let r = 0; r <= has[1]; r++) {
      const p = puts(
        has,
        [k, r, Math.max(0, Math.min(has[2], n - k * 50 - r * 10))],
        n,
        pot,
        black
      )
      if (p && (!top || worth(p.c) < worth(top.c))) top = p
    }
  return top
}
// The same for chips they've chosen themselves. Not one more than it takes.
function puts(
  has: Chips,
  c: Chips,
  n: number,
  pot: Chips,
  black: boolean
): Pay | null {
  if (!theirs(has, c) || (!black && c[0])) return null
  const over = worth(c) - n
  const back =
    over < 0 || over >= (c[2] ? 1 : c[1] ? 10 : 50) ? null : exact(pot, over)
  return back && { c, back }
}
// Which chip has to be broken before n can be counted out of these: a red if one is to spare and only whites are missing, else a black.
function breaks(has: Chips, n: number, black: boolean) {
  const rest = n - (black ? Math.min(has[0], Math.floor(n / 50)) * 50 : 0)
  const r = Math.min(has[1], Math.floor(rest / 10))
  return rest - r * 10 < 10 && has[1] > r ? 1 : 0
}
// One change at a time. After it, ask again: it may take a black for reds first, and then a red for whites.
export function needs(
  t: Table,
  id: string,
  n: number,
  black = true
): Change | null {
  const { has } = player(t, id)
  return exact(has, n, black) ? null : changer(t, id, breaks(has, n, black))
}
// What somebody owes right now and how they can put it in. If c is null, `change` is what they have to change first. In round 1 blacks
// stay out of it, unless they can't do without and nobody at the table can change one. Then as few as it takes.
export interface Owes {
  n: number
  c: Chips | null
  back: Chips
  change: Change | null
}
export function owes(t: Table, id: string): Owes | null {
  const h = t.hand!
  const p = t.players.find(p => p.id === id)
  const s = playing(t) ? h.seats.find(s => s.id === id) : null
  if (!p?.chips || !s || s.folded || h.high <= s.bet) return null
  const n = Math.min(h.high - s.bet, p.chips)
  const black = h.street > 1
  let pay = pays(p.has, n, h.pot, black)
  if (!black && n > small(p.has) && !barred(t, id))
    for (let b = 1; !pay && b <= p.has[0]; b++)
      pay = pays([b, p.has[1], p.has[2]], n, h.pot)
  return pay
    ? { n, ...pay, change: null }
    : {
        n,
        c: null,
        back: NONE,
        change: needs(t, id, n, black) ?? changer(t, id, 1)
      }
}
// Counts an amount out of the pile and gives it to somebody. If the chips there can't make it, one is changed first: with them if they
// can, else with somebody who can. Somebody always can: it would take everybody and the pile having less than 50 in small chips, or fewer
// than 10 whites. The case gives everyone 100 and 20, and sit and leave see to it that it stays enough.
function count(
  t: Table,
  id: string,
  n: number,
  swaps: Over['swaps'] = []
): Chips {
  for (;;) {
    const h = t.hand!
    const c = exact(h.pot, n)
    if (c) {
      h.pot = plus(h.pot, c, -1)
      give(t, player(t, id), c)
      return c
    }
    const k = breaks(h.pot, n, true)
    const i = k + 1
    const q = [
      player(t, id),
      ...[...t.players].sort((a, b) => b.has[i] - a.has[i])
    ].find(q => gives(q.has, k))
    if (!q) throw new Error('these chips cannot be counted out')
    const get = SWAPS[k][0]
    const put = gives(q.has, k)!
    trade(t, q.id, 'pot', put, get)
    swaps.push({ who: q.id, give: put, get })
  }
}

// Dealing is one thing for the whole table: the old cards go back into the deck, everybody who takes part has a white put in for them,
// and four cards each come out. Who has chips but no white gets one by changing with somebody else, just as they would do themselves.
export function deal(
  t: Table,
  rng: Rng,
  now = 0,
  by: string | null = t.dealer,
  who = t.players.map(p => p.id)
) {
  must(!playing(t), 'busy')
  const inn = t.players.filter(p => p.chips && who.includes(p.id))
  const changed: Hand['changed'] = []
  must(inn.length >= 2, 'few')
  if (t.hand?.over) t.hand.over.stacked = Object.keys(t.hand.over.gain)
  for (const p of t.players) p.columns = packed(p.has)
  // The last winner deals. If they left or are out of chips, it passes clockwise.
  let from = t.players.findIndex(p => p.id === by)
  if (from < 0) from = t.players.indexOf(inn[rng(inn.length)])
  const around = [...t.players.slice(from), ...t.players.slice(0, from)].filter(
    p => inn.includes(p)
  )
  for (const p of around) {
    for (
      let c;
      (c = needs(t, p.id, ANTE));
      changed.push({ id: p.id, change: c })
    )
      trade(t, p.id, c.who, c.give, c.get)
    must(p.has[2] >= ANTE, 'change')
    give(t, p, [0, 0, ANTE], -1)
  }
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = 51; i > 0; i--) {
    const j = rng(i + 1)
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  t.dealer = around[0].id
  t.hands++
  t.no++
  t.at = now
  const h: Hand = {
    no: t.no,
    deck,
    pot: [0, 0, ANTE * inn.length],
    lead: 0,
    street: 0,
    first: 0,
    turn: -1,
    high: 0,
    over: null,
    n: 0,
    changed,
    seats: around.map(p => ({
      id: p.id,
      down: [],
      up: [],
      pick: null,
      folded: false,
      acted: false,
      bet: 0,
      paid: ANTE,
      last: null
    }))
  }
  t.hand = h
  for (let i = 0; i < 4; i++) for (const s of h.seats) s.down.push(deck.pop()!)
}

// Turn two of the four up. Everyone does it in their own time, and they're there to see at once, so there's no taking them back.
export function pick(t: Table, id: string, two: number[]) {
  const h = t.hand
  must(h && !h.over && h.street === 0, 'late')
  const s = h!.seats.find(s => s.id === id)
  must(s && !s.folded, 'notyou')
  must(!s!.pick, 'late')
  must(
    Array.isArray(two) &&
      two.length === 2 &&
      two[0] !== two[1] &&
      two.every(c => s!.down.includes(c)),
    'bad'
  )
  s!.pick = [...two]
  s!.up = [...two]
  s!.down = s!.down.filter(c => !two.includes(c))
  if (live(h!).every(s => s.pick)) waitForCard(h!)
}
// Nothing is dealt by itself. What everyone bet stays in front of them until the dealer deals the next card.
function waitForCard(h: Hand) {
  h.due = true
  h.turn = -1
}
export function nextCard(t: Table) {
  const h = t.hand
  must(h && !h.over && h.due, 'late')
  h!.due = false
  nextStreet(t, h!)
}

// Whoever shows the best face-up cards, suits included. Pairs, trips and quads count; straights
// and flushes can't, because nobody ever has five cards face up.
function leader(h: Hand) {
  let at = -1
  let top = -1
  h.seats.forEach((s, i) => {
    if (s.folded) return
    const { score } = rank(s.up)
    if (score > top) {
      top = score
      at = i
    }
  })
  return at
}

function nextStreet(t: Table, h: Hand) {
  // Round 1 is dealt from the dealer. After that, from the best face-up hand.
  const first = (h.first = h.street === 0 ? 0 : leader(h))
  h.street++
  h.high = 0
  h.by = null
  h.back = null
  for (let i = 0; i < h.seats.length; i++) {
    const s = h.seats[(first + i) % h.seats.length]
    s.bet = 0
    s.put = NONE
    s.acted = false
    s.last = null
    if (!s.folded) (h.street === 3 ? s.down : s.up).push(h.deck.pop()!)
  }
  h.lead = leader(h)
  // With at most one person left who has chips, there is nobody to bet against.
  if (spent(t, h)) return done(t, h)
  h.turn = h.lead
  if (chipsOf(t, h.seats[h.turn]) === 0) seek(t, h)
}

// The betting is over: on to the next card, or to the end. After the last bet there's nothing left to decide, so everybody's
// cards turn over at once. And if nobody can bet any more before that, they do so then, and the rest come face up.
const spent = (t: Table, h: Hand) =>
  live(h).filter(s => chipsOf(t, s) > 0).length <= 1
// Chips nobody matched go back as soon as the betting is over, straight from where they stand, as at a real table: nobody can win
// them, so they never join the pile. They are the very chips of that bet if those make the amount, else they're counted out.
function giveBack(t: Table, h: Hand): Back | null {
  const byPaid = [...h.seats].sort((a, b) => b.paid - a.paid)
  const top = byPaid[0]
  const n = top.paid - byPaid[1].paid
  if (n <= 0 || top.folded) return null
  const swaps: Over['swaps'] = []
  const own = exact(top.put ?? NONE, n)
  let c: Chips
  if (own && theirs(h.pot, own)) {
    h.pot = plus(h.pot, own, -1)
    give(t, player(t, top.id), own)
    c = own
  } else c = count(t, top.id, n, swaps)
  top.paid -= n
  top.bet -= n
  top.put = own ? plus(top.put!, own, -1) : (exact(h.pot, top.bet) ?? NONE)
  return { id: top.id, n, c, swaps }
}
function done(t: Table, h: Hand) {
  h.turn = -1
  h.back = giveBack(t, h)
  if (spent(t, h)) h.faceUp = true
  if (h.street < 3) return waitForCard(h)
  finish(t, h, true)
}
// The next person clockwise who still owes a decision, or -1 when the round is done.
function after(t: Table, h: Hand) {
  const n = h.seats.length
  for (let i = 1; i <= n; i++) {
    const at = (h.turn + i) % n
    const s = h.seats[at]
    if (!s.folded && chipsOf(t, s) > 0 && (!s.acted || s.bet < h.high))
      return at
  }
  return -1
}
function seek(t: Table, h: Hand) {
  const at = after(t, h)
  if (at >= 0) h.turn = at
  return at >= 0
}

export interface Options {
  call: number
  check: boolean
  min: number
  max: number
}
export function options(t: Table, id: string): Options | null {
  const h = t.hand
  if (!h || h.over || h.due || h.street === 0 || h.seats[h.turn]?.id !== id)
    return null
  const s = h.seats[h.turn]
  const chips = chipsOf(t, s)
  const all = s.bet + chips
  let max = all
  if (h.high === 0 && h.street === 1) max = Math.min(max, OPEN_CAP)
  // Nothing to gain from betting more than anyone still in could match.
  const rival = Math.max(
    0,
    ...live(h)
      .filter(o => o !== s)
      .map(o => o.bet + chipsOf(t, o))
  )
  max = Math.min(max, rival)
  // Nobody goes all in in round 1: not by raising, and not because someone's bet was too big for them to call.
  if (h.street === 1)
    max = Math.min(
      max,
      ...live(h)
        .filter(o => chipsOf(t, o) > 0)
        .map(o => o.bet + chipsOf(t, o) - 1)
    )
  // And blacks don't count in it, so once nobody can change one any more, the small chips are the limit.
  if (h.street === 1 && !changer(t, id, 0))
    max = Math.min(max, s.bet + small(player(t, id).has))
  const min = h.high + 1
  return {
    call: Math.min(h.high - s.bet, chips),
    check: h.high === s.bet,
    min,
    max: max >= min ? max : 0
  }
}

export function act(t: Table, id: string, m: Move) {
  const o = options(t, id)
  must(o, 'notyou')
  const h = t.hand!
  const s = h.seats[h.turn]
  const { has } = player(t, id)
  const black = h.street > 1
  let c: Chips = NONE
  let back: Chips = NONE
  let source: StackTake | undefined
  if (m.k === 'fold') {
    s.folded = true
    s.last = { k: 'fold', n: 0, allin: false }
  } else if (m.k === 'check') {
    must(o!.check, 'bad')
    s.last = { k: 'check', n: 0, allin: false }
  } else if (m.k === 'call') {
    must(!o!.check, 'bad')
    // Their own choice of chips, or whatever does it. Too big a chip is fine if the pile has the change.
    const w = owes(t, id)!
    const p = m.c ? puts(has, m.c, w.n, h.pot, black || m.c[0] === w.c?.[0]) : w
    must(p?.c, m.c ? 'bad' : 'change')
    c = p!.c!
    back = p!.back
    source = pay(t, s, c, back, m.source)
    s.last = { k: 'call', n: s.bet, allin: chipsOf(t, s) === 0 }
  } else if (m.k === 'raise') {
    must(
      Number.isInteger(m.to) && o!.max > 0 && m.to >= o!.min && m.to <= o!.max,
      'size'
    )
    const opening = h.high === 0
    const n = m.to - s.bet
    const own = m.c ?? exact(has, n, black)
    must(own, 'change')
    must(theirs(has, own!) && worth(own!) === n && (black || !own![0]), 'bad')
    source = pay(t, s, (c = own!), NONE, m.source)
    h.high = s.bet
    h.by = id
    s.last = {
      k: opening ? 'bet' : 'raise',
      n: s.bet,
      allin: chipsOf(t, s) === 0
    }
  } else must(false, 'bad')
  s.acted = true
  s.gone = false
  h.n++
  h.did = {
    ...s.last!,
    id,
    bet: s.bet,
    c,
    back,
    ...(source && (m.k === 'call' || m.k === 'raise') && m.source
      ? { source }
      : {})
  }
  step(t, h)
}

function step(t: Table, h: Hand) {
  if (live(h).length === 1) return finish(t, h, false)
  // One person left with chips, and nothing to call: nobody can bet against them, so don't ask.
  const can = live(h).filter(s => chipsOf(t, s) > 0)
  if ((can.length === 1 && can[0].bet >= h.high) || !seek(t, h)) done(t, h)
}

// The table moves on without someone who has gone quiet: a free check if there is one, else a fold.
export function skip(t: Table, id: string) {
  const h = t.hand
  must(h && !h.over, 'late')
  const s = h!.seats.find(s => s.id === id)
  must(s && !s.folded, 'late')
  if (h!.street === 0) {
    must(!s!.pick, 'late')
    s!.folded = s!.gone = true
    s!.last = { k: 'fold', n: 0, allin: false }
    if (live(h!).length === 1) finish(t, h!, false)
    else if (live(h!).every(s => s.pick)) waitForCard(h!)
  } else {
    must(h!.seats[h!.turn]?.id === id, 'late')
    act(t, id, options(t, id)!.check ? { k: 'check' } : { k: 'fold' })
    s!.gone = true
  }
  say(t, 'skip', id)
}

// Would this person still be asked something in this hand? Not after folding, and not when they're all in or nobody can bet any more:
// then their cards can lie there without them.
export function needed(t: Table, id: string) {
  const h = t.hand
  const s = playing(t) ? h!.seats.find(s => s.id === id) : null
  return (
    !!s &&
    !s.folded &&
    !h!.faceUp &&
    (chipsOf(t, s) > 0 || (h!.street === 0 && !s.pick))
  )
}
// Somebody gets up in the middle of a hand and goes. They lay their cards down, whoever's turn it is, and what they put in stays in the
// pile. For everyone else nothing changes: if it was somebody's turn, it still is. Whoever isn't needed any more can just go.
export function quit(t: Table, id: string) {
  if (!needed(t, id)) return
  const h = t.hand!
  const s = h.seats.find(s => s.id === id)!
  if (h.seats[h.turn]?.id === id) return act(t, id, { k: 'fold' })
  s.folded = true
  s.last = { k: 'fold', n: 0, allin: false }
  const can = live(h).filter(s => chipsOf(t, s) > 0)
  if (live(h).length === 1) finish(t, h, false)
  else if (h.street === 0) {
    if (live(h).every(s => s.pick)) waitForCard(h)
  } else if (h.due) h.faceUp ||= spent(t, h)
  else if (can.length === 1 && can[0].bet >= h.high) done(t, h) // the one whose turn it was has nobody left to bet against
}

// Splits what everyone paid into a main pot and side pots, so nobody can win more from each
// person than they put in themselves.
export function split(
  seats: Pick<Seat, 'id' | 'paid' | 'folded'>[]
): { n: number; who: string[] }[] {
  const levels = [
    ...new Set(seats.filter(s => !s.folded).map(s => s.paid))
  ].sort((a, b) => a - b)
  const out: { n: number; who: string[] }[] = []
  let below = 0
  levels.forEach((level, i) => {
    const top = i === levels.length - 1 ? Infinity : level
    const n = seats.reduce(
      (sum, s) => sum + Math.min(s.paid, top) - Math.min(s.paid, below),
      0
    )
    if (n > 0)
      out.push({
        n,
        who: seats.filter(s => !s.folded && s.paid >= level).map(s => s.id)
      })
    below = level
  })
  return out
}

// The hand is over the moment nothing is left to decide. Whoever won has the chips at once. The cards stay where they are.
function finish(t: Table, h: Hand, showdown: boolean) {
  h.turn = -1
  // If everybody else folded, the betting ends here, and what nobody matched goes back now.
  h.back ??= giveBack(t, h)
  const swaps: Over['swaps'] = [...(h.back?.swaps ?? [])]
  const back: Over['back'] = h.back && {
    id: h.back.id,
    n: h.back.n,
    c: h.back.c
  }
  const cards = (id: string) => {
    const s = h.seats.find(s => s.id === id)!
    return [...s.down, ...s.up]
  }
  const found: Over['best'] = showdown
    ? Object.fromEntries(live(h).map(s => [s.id, best(cards(s.id))]))
    : {}
  const pots: Pot[] = split(h.seats).map(p => ({
    ...p,
    win: showdown
      ? p.who.reduce((a, b) => (found[b].score > found[a].score ? b : a))
      : p.who[0]
  }))
  const before = Object.fromEntries(
    t.players.map(p => [p.id, columnsOf(t, p.id)])
  )
  const gain: Record<string, number> = {}
  const got: Over['got'] = {}
  for (const p of pots) {
    gain[p.win] = (gain[p.win] ?? 0) + p.n
    got[p.win] = plus(got[p.win] ?? NONE, count(t, p.win, p.n, swaps))
  }
  const top = pots[0]
  const same = (id: string) =>
    found[id].score >> 2 === found[top.win].score >> 2
  const bySuit = showdown && top.who.some(id => id !== top.win && same(id))
  h.over = {
    win: top.win,
    pots,
    gain,
    got,
    back,
    swaps,
    best: found,
    shown: showdown ? live(h).map(s => s.id) : [],
    showdown,
    bySuit
  }
  // The winnings lie beside the stacks. Counting a pot can also change chips with
  // the table; only those net changes belong in the original stack places.
  for (const p of t.players)
    p.columns = resizeStacks(before[p.id], stacks(t, p.id))
  t.dealer = top.win // the best hand won, even if someone else took more from a side pot
}

// ---------------------------------------------------------------- what one person may see

// Everything sent to a browser goes through here. Hidden cards leave as a count, never as cards.
export function view(
  t: Table,
  me: string | null,
  online: (id: string) => boolean
) {
  const h = t.hand
  const rich = t.players.filter(p => p.chips)
  return {
    v: t.v,
    stackSources: true as const,
    news: t.news,
    dealer: t.dealer,
    hands: t.hands,
    paper: paper(t),
    loans: t.loans,
    all:
      rich.length === 1 && t.players.length > 1 && !playing(t)
        ? rich[0].id
        : null, // the one person who has all the chips
    players: t.players.map(p => ({
      ...p,
      columns: columnsOf(t, p.id),
      columnReset: unknownColumns(stacks(t, p.id), p.columns),
      on: online(p.id)
    })),
    hand: h && {
      no: h.no,
      n: h.n,
      street: h.street,
      high: h.high,
      over: h.over,
      did: h.did ?? null,
      back: h.back ?? null,
      due: !!h.due,
      faceUp: !!h.faceUp,
      by: h.by ?? null,
      changed: h.changed,
      first: h.seats[h.first ?? 0].id,
      fresh: h.seats.every(s => !s.acted),
      next:
        h.turn < 0 || h.over || h.street === 0
          ? null
          : (h.seats[after(t, h)]?.id ?? null),
      turn: h.turn < 0 ? null : h.seats[h.turn].id,
      lead: h.street > 0 ? h.seats[h.lead].id : null,
      with: h.street > 0 ? rank(h.seats[h.lead].up) : null, // who starts the betting, and with what
      pot: h.pot,
      sum: h.seats.reduce((n, s) => n + s.paid, 0),
      seats: h.seats.map(s => {
        const open =
          s.id === me ||
          (!!h.faceUp && !s.folded) ||
          !!h.over?.shown.includes(s.id)
        return {
          id: s.id,
          folded: s.folded,
          bet: s.bet,
          put: s.put ?? NONE,
          paid: s.paid,
          last: s.last,
          ready: !!s.pick,
          gone: !!s.gone,
          hidden: s.folded && !open ? 0 : s.down.length,
          down: open ? s.down : null,
          up: s.folded && !open ? [] : s.up
        }
      })
    },
    options: me ? options(t, me) : null,
    pay: me ? owes(t, me) : null,
    changes:
      me && t.players.some(p => p.id === me)
        ? SWAPS.map((_, k) => changer(t, me, k))
        : [] // which of SWAPS you could do now, and with whom
  }
}
