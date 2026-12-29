// The game itself. No network and no clock in here, so every rule can be tested on its own.
//
// Chips are counted in whites: 1 red = 10, 1 black = 50. Swapping chips is always allowed at
// those rates, so who holds which colour never changes the game and only the value is tracked.
//
// A card is 0..51. card >> 2 is the rank (0 = two, 12 = ace). card & 3 is the suit, numbered
// weakest to strongest in the Korean order: 0 club, 1 heart, 2 diamond, 3 spade.

export const ANTE = 1
export const OPEN_CAP = 4 // most you can open with in betting rounds 1 and 2; raises can be any size
export const STACK = 300 // one starting stack: see test/stack.ts for where this comes from
export const MAX_PLAYERS = 4

export interface Player { id: string; name: string; chips: number; stacks: number; away: boolean }
export interface Last { k: 'fold' | 'check' | 'call' | 'bet' | 'raise'; n: number; allin: boolean }
export interface Seat {
  id: string; down: number[]; up: number[]; pick: number[] | null
  folded: boolean; acted: boolean; bet: number; paid: number; last: Last | null
  gone?: boolean // the others went on without them, and they haven't decided anything since
}
export interface Best { cat: number; ranks: number[]; run: '' | 'top' | 'wheel'; cards: number[]; score: number }
export interface Pot { n: number; who: string[]; win: string }
export interface Over {
  pots: Pot[]; gain: Record<string, number>; back: { id: string; n: number } | null
  best: Record<string, Best>; shown: string[]; showdown: boolean
  bySuit: boolean // two hands were identical, so the suit decided the main pot
}
export interface Hand {
  no: number; seats: Seat[]; deck: number[]; lead: number
  street: 0 | 1 | 2 | 3 // 0 = choosing two cards to show, then the three betting rounds
  first: number // where this round's deal started
  turn: number; high: number; over: Over | null
  n: number // decisions made so far, so a late double-tap can be told apart from a new one
  did?: Last & { id: string; bet: number } // the latest decision, which a new round would otherwise wipe away
}
export interface News { n: number; k: string; who: string }
export interface Night { at: number; rows: { name: string; net: number }[] }
export interface Table {
  v: number; players: Player[]; dealer: string | null
  hands: number; hand: Hand | null; news: News | null
  no: number // counts every hand ever dealt, so two hands never share a number
  at: number // when the last hand was dealt
  last: Night | null // how the previous night ended
  prev?: { who: string; n: number; best: Pick<Best, 'cat' | 'ranks' | 'run'> | null } | null // how the last hand ended, for whoever missed it
}
export type Rng = (below: number) => number
export type Move = { k: 'fold' } | { k: 'check' } | { k: 'call' } | { k: 'raise'; to: number }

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
  ({ v: 1, players: [], dealer: null, hands: 0, no: 0, hand: null, news: null, at: 0, last: null })

const player = (t: Table, id: string) => {
  const p = t.players.find(p => p.id === id)
  must(p, 'gone')
  return p!
}
export const playing = (t: Table) => !!t.hand && !t.hand.over
const say = (t: Table, k: string, who: string) => { t.news = { n: (t.news?.n ?? 0) + 1, k, who } }

export function sit(t: Table, id: string, name: string) {
  must(t.players.length < MAX_PLAYERS, 'full')
  t.players.push({ id, name, chips: STACK, stacks: 1, away: false })
  say(t, 'sat', id)
}
export function leave(t: Table, id: string) {
  must(!playing(t) || !t.hand!.seats.some(s => s.id === id), 'busy')
  player(t, id)
  if (t.dealer === id) t.dealer = t.players[(t.players.findIndex(p => p.id === id) + 1) % t.players.length].id // passes clockwise
  t.players = t.players.filter(p => p.id !== id)
  if (t.hand?.seats.some(s => s.id === id)) t.hand = null
}
export function restack(t: Table, id: string) {
  must(!playing(t) || !t.hand!.seats.some(s => s.id === id), 'busy')
  const p = player(t, id)
  p.chips += STACK
  p.stacks++
  say(t, 'stack', id)
}
// A hand nobody came back to: everyone takes back what they put in.
export function abandon(t: Table) {
  if (playing(t)) for (const s of t.hand!.seats) player(t, s.id).chips += s.paid
  t.hand = null
}
// Calling it a night: write down how everyone did, then hand out fresh stacks for next time.
export function endNight(t: Table, who: string) {
  must(!playing(t), 'busy')
  if (t.hands) t.last = { at: t.at, rows: t.players.map(p => ({ name: p.name, net: p.chips - p.stacks * STACK })) }
  for (const p of t.players) { p.chips = STACK; p.stacks = 1; p.away = false }
  t.hand = null
  t.prev = null
  t.dealer = null
  t.hands = 0
  say(t, 'night', who)
}

// ---------------------------------------------------------------- one hand

const chipsOf = (t: Table, s: Seat) => player(t, s.id).chips
const live = (h: Hand) => h.seats.filter(s => !s.folded)

function pay(t: Table, s: Seat, n: number) {
  const p = player(t, s.id)
  const real = Math.min(n, p.chips)
  p.chips -= real
  s.bet += real
  s.paid += real
}

// `ready` is who should be dealt in: here, not sitting out. People with no chips are skipped.
export function deal(t: Table, ready: string[], rng: Rng, now = 0) {
  must(!playing(t), 'busy')
  const inn = t.players.filter(p => ready.includes(p.id) && !p.away && p.chips > 0)
  must(inn.length >= 2, 'few')
  // The last winner deals. If they left or are out of chips, it passes clockwise.
  let from = t.players.findIndex(p => p.id === t.dealer)
  if (from < 0) from = t.players.indexOf(inn[rng(inn.length)])
  const around = [...t.players.slice(from), ...t.players.slice(0, from)].filter(p => inn.includes(p))
  const deck = Array.from({ length: 52 }, (_, i) => i)
  for (let i = 51; i > 0; i--) { const j = rng(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]] }
  t.dealer = around[0].id
  t.hands++
  t.no++
  t.at = now
  const h: Hand = {
    no: t.no, deck, lead: 0, street: 0, first: 0, turn: -1, high: 0, over: null, n: 0,
    seats: around.map(p => ({
      id: p.id, down: [], up: [], pick: null, folded: false, acted: false, bet: 0, paid: 0, last: null,
    })),
  }
  t.hand = h
  for (const s of h.seats) { pay(t, s, ANTE); s.bet = 0 }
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
  nextStreet(t, h)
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
  if (h.street === 3) return showdown(t, h)
  // Round 1 is dealt from the dealer. After that, from the best face-up hand.
  const first = h.first = h.street === 0 ? 0 : leader(h)
  h.street++
  h.high = 0
  for (let i = 0; i < h.seats.length; i++) {
    const s = h.seats[(first + i) % h.seats.length]
    s.bet = 0
    s.acted = false
    s.last = null
    if (!s.folded) (h.street === 3 ? s.down : s.up).push(h.deck.pop()!)
  }
  h.lead = leader(h)
  // With at most one person left who has chips, there is nobody to bet against.
  if (live(h).filter(s => chipsOf(t, s) > 0).length <= 1) return nextStreet(t, h)
  h.turn = h.lead
  if (chipsOf(t, h.seats[h.turn]) === 0) seek(t, h)
}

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
  if (!h || h.over || h.street === 0 || h.seats[h.turn]?.id !== id) return null
  const s = h.seats[h.turn], chips = chipsOf(t, s), all = s.bet + chips
  let max = all
  if (h.high === 0 && h.street < 3) max = Math.min(max, OPEN_CAP)
  // Nothing to gain from betting more than anyone still in could match.
  const rival = Math.max(0, ...live(h).filter(o => o !== s).map(o => o.bet + chipsOf(t, o)))
  max = Math.min(max, rival)
  // Nobody goes all in in round 1: not by raising, and not because someone's bet was too big for them to call.
  if (h.street === 1) max = Math.min(max, ...live(h).filter(o => chipsOf(t, o) > 0).map(o => o.bet + chipsOf(t, o) - 1))
  const min = h.high + 1
  return { call: Math.min(h.high - s.bet, chips), check: h.high === s.bet, min, max: max >= min ? max : 0 }
}

export function act(t: Table, id: string, m: Move) {
  const o = options(t, id)
  must(o, 'notyou')
  const h = t.hand!, s = h.seats[h.turn]
  if (m.k === 'fold') {
    s.folded = true
    s.last = { k: 'fold', n: 0, allin: false }
  } else if (m.k === 'check') {
    must(o!.check, 'bad')
    s.last = { k: 'check', n: 0, allin: false }
  } else if (m.k === 'call') {
    must(!o!.check, 'bad')
    pay(t, s, o!.call)
    s.last = { k: 'call', n: s.bet, allin: chipsOf(t, s) === 0 }
  } else if (m.k === 'raise') {
    must(Number.isInteger(m.to) && o!.max > 0 && m.to >= o!.min && m.to <= o!.max, 'size')
    const opening = h.high === 0
    pay(t, s, m.to - s.bet)
    h.high = s.bet
    s.last = { k: opening ? 'bet' : 'raise', n: s.bet, allin: chipsOf(t, s) === 0 }
  } else must(false, 'bad')
  s.acted = true
  s.gone = false
  h.n++
  h.did = { ...s.last!, id, bet: s.bet }
  step(t, h)
}

function step(t: Table, h: Hand) {
  if (live(h).length === 1) return finish(t, h, false)
  // One person left with chips, and nothing to call: nobody can bet against them, so don't ask.
  const can = live(h).filter(s => chipsOf(t, s) > 0)
  if ((can.length === 1 && can[0].bet >= h.high) || !seek(t, h)) nextStreet(t, h)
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
    else if (live(h!).every(s => s.pick)) reveal(t, h!)
  } else {
    must(h!.seats[h!.turn].id === id, 'late')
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

const showdown = (t: Table, h: Hand) => finish(t, h, true)

function finish(t: Table, h: Hand, showdown: boolean) {
  h.turn = -1
  // Chips nobody matched go straight back.
  const byPaid = [...h.seats].sort((a, b) => b.paid - a.paid)
  let back: Over['back'] = null
  if (byPaid[0].paid > byPaid[1].paid && !byPaid[0].folded) {
    const n = byPaid[0].paid - byPaid[1].paid
    byPaid[0].paid -= n
    player(t, byPaid[0].id).chips += n
    back = { id: byPaid[0].id, n }
  }
  const cards = (id: string) => { const s = h.seats.find(s => s.id === id)!; return [...s.down, ...s.up] }
  const found: Over['best'] = showdown ? Object.fromEntries(live(h).map(s => [s.id, best(cards(s.id))])) : {}
  const pots: Pot[] = split(h.seats).map(p => ({
    ...p, win: showdown ? p.who.reduce((a, b) => (found[b].score > found[a].score ? b : a)) : p.who[0],
  }))
  const gain: Record<string, number> = {}
  for (const p of pots) {
    gain[p.win] = (gain[p.win] ?? 0) + p.n
    player(t, p.win).chips += p.n
  }
  const top = pots[0], same = (id: string) => found[id].score >> 2 === found[top.win].score >> 2
  const bySuit = showdown && top.who.some(id => id !== top.win && same(id))
  h.over = { pots, gain, back, best: found, shown: showdown ? live(h).map(s => s.id) : [], showdown, bySuit }
  const b = found[top.win]
  t.prev = { who: top.win, n: gain[top.win], best: b ? { cat: b.cat, ranks: b.ranks, run: b.run } : null }
  t.dealer = top.win // the best hand won, even if someone else took more from a side pot
}

// After a hand, anyone can turn their cards over to prove a point.
export function show(t: Table, id: string) {
  const h = t.hand
  must(h?.over && h.seats.some(s => s.id === id), 'late')
  if (!h!.over!.shown.includes(id)) h!.over!.shown.push(id)
}

// ---------------------------------------------------------------- what one person may see

// Everything sent to a browser goes through here. Hidden cards leave as a count, never as cards.
export function view(t: Table, me: string | null, online: (id: string) => boolean) {
  const h = t.hand
  return {
    v: t.v, news: t.news, dealer: t.dealer, hands: t.hands, last: t.last, prev: t.prev ?? null,
    players: t.players.map(p => ({ ...p, on: online(p.id) })),
    hand: h && {
      no: h.no, n: h.n, street: h.street, high: h.high, over: h.over, did: h.did ?? null,
      first: h.seats[h.first ?? 0].id, fresh: h.seats.every(s => !s.acted),
      next: h.turn < 0 || h.over || h.street === 0 ? null : h.seats[after(t, h)]?.id ?? null,
      turn: h.turn < 0 ? null : h.seats[h.turn].id,
      lead: h.street > 0 ? h.seats[h.lead].id : null,
      pot: h.seats.reduce((n, s) => n + s.paid, 0),
      seats: h.seats.map(s => {
        const open = s.id === me || !!h.over?.shown.includes(s.id)
        return {
          id: s.id, folded: s.folded, bet: s.bet, paid: s.paid, last: s.last, ready: !!s.pick, gone: !!s.gone,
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
