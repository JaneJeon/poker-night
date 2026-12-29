// The game itself. No network and no clock in here, so every rule can be tested on its own.
//
// Chips are real things here. Everyone holds so many blacks, reds and whites, and they move only when someone
// moves them. 1 red = 10 whites and 1 black = 5 reds, and you can change with the case at any time, yourself.
//
// A card is 0..51. card >> 2 is the rank (0 = two, 12 = ace). card & 3 is the suit, numbered
// weakest to strongest in the Korean order: 0 club, 1 heart, 2 diamond, 3 spade.

export const ANTE = 1
export const OPEN_CAP = 4 // most you can open with in the first round of betting; raises can be any size
export const STACK = 300 // one starting stack: see test/stack.ts for where this comes from
export const MAX_PLAYERS = 4

export type Chips = [number, number, number] // blacks, reds, whites
export const CASE: Chips = [4, 8, 20] // what everyone starts with: 300
export const NONE: Chips = [0, 0, 0]
export const worth = (c: Chips) => c[0] * 50 + c[1] * 10 + c[2]
export const plus = (a: Chips, b: Chips, k = 1): Chips => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]
// Counts out an exact amount from the chips someone has, biggest first. Null when they'd need change for it.
export function exact(has: Chips, n: number, black = true): Chips | null {
  const k = black ? Math.min(has[0], Math.floor(n / 50)) : 0, r = Math.min(has[1], Math.floor((n - k * 50) / 10)), w = n - k * 50 - r * 10
  return w <= has[2] ? [k, r, w] : null
}
const fewest = (n: number) => exact([1e9, 1e9, 1e9], n)!
// What the case gives for what. The first two break a chip up, the last two put chips together.
export const SWAPS: [Chips, Chips][] = [[[1, 0, 0], [0, 5, 0]], [[0, 1, 0], [0, 0, 10]], [[0, 0, 10], [0, 1, 0]], [[0, 5, 0], [1, 0, 0]]]

export interface Player { id: string; name: string; chips: number; has: Chips; stacks: number; away: boolean }
export interface Last { k: 'fold' | 'check' | 'call' | 'bet' | 'raise'; n: number; allin: boolean }
export interface Seat {
  id: string; down: number[]; up: number[]; pick: number[] | null
  folded: boolean; acted: boolean; put: Chips; bet: number; paid: number; last: Last | null // put: the chips lying in front of them, worth `bet`
  gone?: boolean // the others went on without them, and they haven't decided anything since
}
export interface Best { cat: number; ranks: number[]; run: '' | 'top' | 'wheel'; cards: number[]; score: number }
export interface Pot { n: number; who: string[]; win: string }
export interface Over {
  pots: Pot[]; gain: Record<string, number>; got: Record<string, Chips>; back: { id: string; n: number; c: Chips } | null
  best: Record<string, Best>; shown: string[]; showdown: boolean
  bySuit: boolean // two hands were identical, so the suit decided the main pot
  dealt: string | null // who had the deck during this hand. They keep it until the pot has been taken
  taken: boolean // the pot lies in the middle until the winner takes it
}
export interface Hand {
  no: number; seats: Seat[]; deck: number[]; pot: Chips; lead: number
  street: 0 | 1 | 2 | 3 // 0 = choosing two cards to show, then the three betting rounds
  first: number // where this round's deal started
  turn: number; high: number; over: Over | null
  n: number // decisions made so far, so a late double-tap can be told apart from a new one
  due?: boolean // the betting is done, and everyone is waiting for the dealer to deal the next card
  showing?: string[] | null // the last bets are in: who has turned their cards over so far
  by?: string | null // whose bet it is that the others have to match
  did?: Last & { id: string; bet: number; c: Chips } // the latest decision, which a new round would otherwise wipe away
}
export interface News { n: number; k: string; who: string }
export interface Night { at: number; rows: { name: string; net: number }[] }
export interface Table {
  v: number; players: Player[]; dealer: string | null
  in: string[] // who has put their white in for the next hand
  hands: number; hand: Hand | null; news: News | null
  no: number // counts every hand ever dealt, so two hands never share a number
  at: number // when the last hand was dealt
  last: Night | null // how the previous night ended
  open?: boolean // the cards are gathered and the next hand is on: everyone may put in their white
}
export type Rng = (below: number) => number
export type Move = { k: 'fold' } | { k: 'check' } | { k: 'call'; c?: Chips } | { k: 'raise'; to: number; c?: Chips }

export class Nope extends Error {}
const must = (ok: unknown, why: string) => { if (!ok) throw new Nope(why) }

// ---------------------------------------------------------------- hand ranking

const HIGH = 0, PAIR = 1, TWO = 2, TRIPS = 3, STRAIGHT = 4, FLUSH = 5, FULL = 6, QUADS = 7, SFLUSH = 8

// Ranks 1 to 5 cards. Straights and flushes need all five. The score is one comparable number:
// category, then up to five ranks, then the suit of the leading card. Suits decide only when
// everything else is equal, so no two hands ever tie. A-2-3-4-5 is the lowest straight.
export function rank(cards: number[]): Best {
  const count = new Array(13).fill(0)
  for (const c of cards) count[c >> 2]++
  const ranks: number[] = []
  for (let n = 4; n > 0; n--) for (let i = 12; i >= 0; i--) if (count[i] === n) ranks.push(i)
  const [a, b] = [count[ranks[0]], ranks.length > 1 ? count[ranks[1]] : 0]
  let cat = a === 4 ? QUADS : a === 3 ? (b >= 2 ? FULL : TRIPS) : a === 2 ? (b === 2 ? TWO : PAIR) : HIGH
  let run: Best['run'] = '', digits = ranks
  if (ranks.length === 5) {
    const wheel = ranks[0] === 12 && ranks[1] === 3
    const straight = wheel || ranks[0] - ranks[4] === 4
    const flush = cards.every(c => (c & 3) === (cards[0] & 3))
    if (straight) {
      run = wheel ? 'wheel' : ranks[0] === 12 ? 'top' : ''
      digits = [wheel ? 3 : ranks[0]]
    }
    if (straight || flush) cat = straight && flush ? SFLUSH : flush ? FLUSH : STRAIGHT
  }
  let score = cat
  for (let i = 0; i < 5; i++) score = score * 16 + (digits[i] ?? 0)
  let suit = 0
  for (const c of cards) if (c >> 2 === digits[0] && (c & 3) > suit) suit = c & 3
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
    for (let i = from; i <= cards.length - (5 - five.length); i++) pickFive(i + 1, [...five, cards[i]])
  }
  pickFive(0, [])
  return top!
}

// ---------------------------------------------------------------- table

export const newTable = (): Table =>
  ({ v: 1, players: [], in: [], dealer: null, hands: 0, no: 0, hand: null, news: null, at: 0, last: null })

export const player = (t: Table, id: string) => {
  const p = t.players.find(p => p.id === id)
  must(p, 'gone')
  return p!
}
const give = (p: Player, c: Chips, k = 1) => { p.has = plus(p.has, c, k); p.chips = worth(p.has) }
export const playing = (t: Table) => !!t.hand && !t.hand.over
const say = (t: Table, k: string, who: string) => { t.news = { n: (t.news?.n ?? 0) + 1, k, who } }

export function sit(t: Table, id: string, name: string) {
  must(t.players.length < MAX_PLAYERS, 'full')
  t.players.push({ id, name, chips: STACK, has: [...CASE], stacks: 1, away: false })
  say(t, 'sat', id)
}
export function leave(t: Table, id: string) {
  must(!playing(t) || !t.hand!.seats.some(s => s.id === id), 'busy')
  player(t, id)
  if (t.dealer === id) t.dealer = t.players[(t.players.findIndex(p => p.id === id) + 1) % t.players.length].id // passes clockwise
  t.players = t.players.filter(p => p.id !== id)
  t.in = t.in.filter(x => x !== id)
  if (t.hand?.seats.some(s => s.id === id)) t.hand = null
}
export function restack(t: Table, id: string) {
  must(!playing(t) || !t.hand!.seats.some(s => s.id === id), 'busy')
  const p = player(t, id)
  give(p, CASE)
  p.stacks++
  say(t, 'stack', id)
}
// A hand nobody came back to: everyone takes back what they put in.
export function abandon(t: Table) {
  if (playing(t)) for (const s of t.hand!.seats) give(player(t, s.id), fewest(s.paid))
  t.hand = null
}
// Calling it a night: write down how everyone did, then hand out fresh stacks for next time.
export function endNight(t: Table, who: string) {
  must(!playing(t), 'busy')
  for (const id of [...t.in]) out(t, id)
  if (t.hands) t.last = { at: t.at, rows: t.players.map(p => ({ name: p.name, net: p.chips - p.stacks * STACK })) }
  for (const p of t.players) { p.has = [...CASE]; p.chips = STACK; p.stacks = 1; p.away = false }
  t.hand = null
  t.open = false
  t.dealer = null
  t.hands = 0
  say(t, 'night', who)
}

// ---------------------------------------------------------------- one hand

const chipsOf = (t: Table, s: Seat) => player(t, s.id).chips
const live = (h: Hand) => h.seats.filter(s => !s.folded)

function pay(t: Table, s: Seat, c: Chips) {
  give(player(t, s.id), c, -1)
  s.put = plus(s.put, c)
  s.bet += worth(c)
  s.paid += worth(c)
}
// Changing chips with the case. Allowed at any time, and nobody ever does it for you.
export function swap(t: Table, id: string, k: number) {
  const p = player(t, id), [a, b] = SWAPS[k] ?? []
  must(a && a.every((n, i) => p.has[i] >= n), 'bad')
  give(p, a, -1)
  give(p, b)
}

// Starting a hand and putting in your white are two things. First whoever has the deck gathers the cards, and with that the
// last hand is over for everybody. Then everyone puts in their own white, and that is how you join. Then the dealer deals.
export function start(t: Table) {
  must(!playing(t) && !t.open, 'late')
  if (t.hand?.over) t.hand.over.taken = true
  t.hand = null
  t.open = true
}
export function ante(t: Table, id: string) {
  const p = player(t, id)
  must(!playing(t) && t.open, 'busy')
  must(!t.in.includes(id), 'late')
  must(p.has[2] >= ANTE, 'change')
  give(p, [0, 0, ANTE], -1)
  p.away = false
  t.in.push(id)
}
export function out(t: Table, id: string) {
  if (!t.in.includes(id)) return
  give(player(t, id), [0, 0, ANTE])
  t.in = t.in.filter(x => x !== id)
}
export function deal(t: Table, rng: Rng, now = 0, by?: string) {
  must(!playing(t), 'busy')
  const inn = t.players.filter(p => t.in.includes(p.id))
  must(inn.length >= 2, 'few')
  // The last winner deals. If they left or are out of chips, it passes clockwise.
  let from = t.players.findIndex(p => p.id === (by ?? t.dealer))
  if (from < 0) from = t.players.indexOf(inn[rng(inn.length)])
  const around = [...t.players.slice(from), ...t.players.slice(0, from)].filter(p => inn.includes(p))
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = 51; i > 0; i--) { const j = rng(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]] }
  t.dealer = around[0].id
  t.hands++
  t.no++
  t.at = now
  const h: Hand = {
    no: t.no, deck, pot: [0, 0, ANTE * inn.length], lead: 0, street: 0, first: 0, turn: -1, high: 0, over: null, n: 0,
    seats: around.map(p => ({
      id: p.id, down: [], up: [], pick: null, folded: false, acted: false, put: NONE, bet: 0, paid: ANTE, last: null,
    })),
  }
  t.hand = h
  t.open = false
  t.in = []
  for (let i = 0; i < 4; i++) for (const s of h.seats) s.down.push(deck.pop()!)
}

// Choose two of the four to turn up. You can change your mind until everyone has chosen.
export function pick(t: Table, id: string, two: number[]) {
  const h = t.hand
  must(h && !h.over && h.street === 0, 'late')
  const s = h!.seats.find(s => s.id === id)
  must(s && !s.folded, 'notyou')
  must(Array.isArray(two) && two.length === 2 && two[0] !== two[1] && two.every(c => s!.down.includes(c)), 'bad')
  s!.pick = [...two]
  if (live(h!).every(s => s.pick)) reveal(t, h!)
}
function reveal(t: Table, h: Hand) {
  for (const s of live(h)) {
    s.up = s.pick!
    s.down = s.down.filter(c => !s.up.includes(c))
  }
  waitForCard(h)
}
// Nothing is dealt by itself. What everyone bet stays in front of them until the dealer deals the next card.
function waitForCard(h: Hand) { h.due = true; h.turn = -1 }
export function nextCard(t: Table) {
  const h = t.hand
  must(h && !h.over && h.due, 'late')
  h!.due = false
  nextStreet(t, h!)
}

// Whoever shows the best face-up cards, suits included. Pairs, trips and quads count; straights
// and flushes can't, because nobody ever has five cards face up.
function leader(h: Hand) {
  let at = -1, top = -1
  h.seats.forEach((s, i) => {
    if (s.folded) return
    const { score } = rank(s.up)
    if (score > top) { top = score; at = i }
  })
  return at
}

function nextStreet(t: Table, h: Hand) {
  // Round 1 is dealt from the dealer. After that, from the best face-up hand.
  const first = h.first = h.street === 0 ? 0 : leader(h)
  h.street++
  h.high = 0
  h.by = null
  for (let i = 0; i < h.seats.length; i++) {
    const s = h.seats[(first + i) % h.seats.length]
    h.pot = plus(h.pot, s.put)
    s.put = NONE
    s.bet = 0
    s.acted = false
    s.last = null
    if (!s.folded) (h.street === 3 ? s.down : s.up).push(h.deck.pop()!)
  }
  h.lead = leader(h)
  // With at most one person left who has chips, there is nobody to bet against.
  if (live(h).filter(s => chipsOf(t, s) > 0).length <= 1) return done(t, h)
  h.turn = h.lead
  if (chipsOf(t, h.seats[h.turn]) === 0) seek(t, h)
}

// The betting is over: on to the next card, or to turning over. Everyone turns over their own, in any order, and nothing
// is decided before the last one has. The bets stay where they are until then.
const done = (t: Table, h: Hand) => { if (h.street === 3) { h.showing = []; h.turn = -1 } else waitForCard(h) }
// The next person clockwise who still owes a decision, or -1 when the round is done.
function after(t: Table, h: Hand) {
  const n = h.seats.length
  for (let i = 1; i <= n; i++) {
    const at = (h.turn + i) % n, s = h.seats[at]
    if (!s.folded && chipsOf(t, s) > 0 && (!s.acted || s.bet < h.high)) return at
  }
  return -1
}
function seek(t: Table, h: Hand) {
  const at = after(t, h)
  if (at >= 0) h.turn = at
  return at >= 0
}

export interface Options { call: number; check: boolean; min: number; max: number }
export function options(t: Table, id: string): Options | null {
  const h = t.hand
  if (!h || h.over || h.due || h.street === 0 || h.seats[h.turn]?.id !== id) return null
  const s = h.seats[h.turn], chips = chipsOf(t, s), all = s.bet + chips
  let max = all
  if (h.high === 0 && h.street === 1) max = Math.min(max, OPEN_CAP)
  // Nothing to gain from betting more than anyone still in could match.
  const rival = Math.max(0, ...live(h).filter(o => o !== s).map(o => o.bet + chipsOf(t, o)))
  max = Math.min(max, rival)
  // Nobody goes all in in round 1: not by raising, and not because someone's bet was too big for them to call.
  if (h.street === 1) max = Math.min(max, ...live(h).filter(o => chipsOf(t, o) > 0).map(o => o.bet + chipsOf(t, o) - 1))
  const min = h.high + 1
  return { call: Math.min(h.high - s.bet, chips), check: h.high === s.bet, min, max: max >= min ? max : 0 }
}

// Chips someone says they're pushing in: really theirs, and worth exactly what they should be.
const owns = (has: Chips, c: Chips, n: number, black: boolean) => Array.isArray(c) && c.length === 3 && c.every((x, i) => Number.isInteger(x) && x >= 0 && x <= has[i]) && worth(c) === n && (black || !c[0])
export function act(t: Table, id: string, m: Move) {
  const o = options(t, id)
  must(o, 'notyou')
  const h = t.hand!, s = h.seats[h.turn], { has } = player(t, id), black = h.street > 1
  let c: Chips | null = NONE
  if (m.k === 'fold') {
    s.folded = true
    s.last = { k: 'fold', n: 0, allin: false }
  } else if (m.k === 'check') {
    must(o!.check, 'bad')
    s.last = { k: 'check', n: 0, allin: false }
  } else if (m.k === 'call') {
    must(!o!.check, 'bad')
    c = m.c ?? exact(has, o!.call, black)
    must(c, 'change')
    must(owns(has, c!, o!.call, black), 'bad')
    pay(t, s, c!)
    s.last = { k: 'call', n: s.bet, allin: chipsOf(t, s) === 0 }
  } else if (m.k === 'raise') {
    must(Number.isInteger(m.to) && o!.max > 0 && m.to >= o!.min && m.to <= o!.max, 'size')
    const opening = h.high === 0
    c = m.c ?? exact(has, m.to - s.bet, black)
    must(c, 'change')
    must(owns(has, c!, m.to - s.bet, black), 'bad')
    pay(t, s, c!)
    h.high = s.bet
    h.by = id
    s.last = { k: opening ? 'bet' : 'raise', n: s.bet, allin: chipsOf(t, s) === 0 }
  } else must(false, 'bad')
  s.acted = true
  s.gone = false
  h.n++
  h.did = { ...s.last!, id, bet: s.bet, c: c! }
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
  if (h!.showing) show(t, id)
  else if (h!.street === 0) {
    must(!s!.pick, 'late')
    s!.folded = s!.gone = true
    s!.last = { k: 'fold', n: 0, allin: false }
    if (live(h!).length === 1) finish(t, h!, false)
    else if (live(h!).every(s => s.pick)) reveal(t, h!)
  } else {
    must(h!.seats[h!.turn]?.id === id, 'late')
    act(t, id, options(t, id)!.check ? { k: 'check' } : { k: 'fold' })
    s!.gone = true
  }
  say(t, 'skip', id)
}

// Splits what everyone paid into a main pot and side pots, so nobody can win more from each
// person than they put in themselves.
export function split(seats: Pick<Seat, 'id' | 'paid' | 'folded'>[]): { n: number; who: string[] }[] {
  const levels = [...new Set(seats.filter(s => !s.folded).map(s => s.paid))].sort((a, b) => a - b)
  const out: { n: number; who: string[] }[] = []
  let below = 0
  levels.forEach((level, i) => {
    const top = i === levels.length - 1 ? Infinity : level
    const n = seats.reduce((sum, s) => sum + Math.min(s.paid, top) - Math.min(s.paid, below), 0)
    if (n > 0) out.push({ n, who: seats.filter(s => !s.folded && s.paid >= level).map(s => s.id) })
    below = level
  })
  return out
}

function finish(t: Table, h: Hand, showdown: boolean) {
  h.turn = -1
  // Chips nobody matched go straight back.
  const byPaid = [...h.seats].sort((a, b) => b.paid - a.paid)
  let back: Over['back'] = null, all = h.seats.reduce((c, s) => plus(c, s.put), h.pot)
  // Takes an amount out of the middle. If the chips there can't make it, the case changes what's needed.
  const take = (n: number, from = all) => { const c = exact(from, n) ?? exact(all, n); all = c ? plus(all, c, -1) : fewest(worth(all) - n); return c ?? fewest(n) }
  if (byPaid[0].paid > byPaid[1].paid && !byPaid[0].folded) {
    const n = byPaid[0].paid - byPaid[1].paid
    byPaid[0].paid -= n
    const c = take(n, byPaid[0].put)
    give(player(t, byPaid[0].id), c)
    back = { id: byPaid[0].id, n, c }
  }
  const cards = (id: string) => { const s = h.seats.find(s => s.id === id)!; return [...s.down, ...s.up] }
  const found: Over['best'] = showdown ? Object.fromEntries(live(h).map(s => [s.id, best(cards(s.id))])) : {}
  const pots: Pot[] = split(h.seats).map(p => ({
    ...p, win: showdown ? p.who.reduce((a, b) => (found[b].score > found[a].score ? b : a)) : p.who[0],
  }))
  const gain: Record<string, number> = {}, got: Over['got'] = {}
  for (const p of pots) {
    const c = take(p.n)
    gain[p.win] = (gain[p.win] ?? 0) + p.n
    got[p.win] = plus(got[p.win] ?? NONE, c)
    give(player(t, p.win), c)
  }
  const top = pots[0], same = (id: string) => found[id].score >> 2 === found[top.win].score >> 2
  const bySuit = showdown && top.who.some(id => id !== top.win && same(id))
  h.over = { pots, gain, got, back, best: found, shown: showdown ? live(h).map(s => s.id) : [], showdown, bySuit, dealt: t.dealer, taken: false }
  t.dealer = top.win // the best hand won, even if someone else took more from a side pot
}

// The winner pulls the pot in. Until then everyone can look as long as they like. The chips were already counted out to them.
export function take(t: Table) {
  const o = t.hand?.over
  must(o && !o.taken, 'late')
  o!.taken = true
}

// You turn your own cards over: when the betting is done, or after the hand to prove a point.
export function show(t: Table, id: string) {
  const h = t.hand, s = h?.seats.find(s => s.id === id)
  must(h && s && (h.over || (h.showing && !s.folded)), 'late')
  const up = h!.over?.shown ?? h!.showing!
  if (up.includes(id)) return
  up.push(id)
  if (h!.over) return
  h!.n++
  h!.did = undefined
  if (live(h!).every(s => up.includes(s.id))) finish(t, h!, true)
}

// ---------------------------------------------------------------- what one person may see

// Everything sent to a browser goes through here. Hidden cards leave as a count, never as cards.
export function view(t: Table, me: string | null, online: (id: string) => boolean) {
  const h = t.hand
  return {
    v: t.v, news: t.news, dealer: t.dealer, hands: t.hands, last: t.last, in: t.in, open: !!t.open,
    players: t.players.map(p => ({ ...p, on: online(p.id) })),
    hand: h && {
      no: h.no, n: h.n, street: h.street, high: h.high, over: h.over, did: h.did ?? null, due: !!h.due, showing: (!h.over && h.showing) || null, by: h.by ?? null,
      first: h.seats[h.first ?? 0].id, fresh: h.seats.every(s => !s.acted),
      next: h.turn < 0 || h.over || h.street === 0 ? null : h.seats[after(t, h)]?.id ?? null,
      turn: h.turn < 0 ? null : h.seats[h.turn].id,
      lead: h.street > 0 ? h.seats[h.lead].id : null,
      pot: h.pot, sum: h.seats.reduce((n, s) => n + s.paid, 0),
      seats: h.seats.map(s => {
        const open = s.id === me || !!(h.over?.shown ?? h.showing)?.includes(s.id)
        return {
          id: s.id, folded: s.folded, put: s.put, bet: s.bet, paid: s.paid, last: s.last, ready: !!s.pick, gone: !!s.gone,
          hidden: s.folded && !open ? 0 : s.down.length,
          down: open ? s.down : null,
          up: s.folded && !open ? [] : s.up,
          pick: s.id === me ? s.pick : null,
        }
      }),
    },
    options: me ? options(t, me) : null,
    mine: mineSoFar(t, me),
  }
}
function mineSoFar(t: Table, me: string | null) {
  const s = t.hand?.seats.find(s => s.id === me)
  return s && !t.hand!.over ? best([...s.down, ...s.up]) : null
}
