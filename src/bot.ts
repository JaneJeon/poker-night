// A practice opponent. It is handed the same view a person gets, so it can't see hidden cards.
import {
  best,
  exact,
  needs,
  options,
  owes,
  player,
  rank,
  raiseCanBeCalled,
  type Change,
  type Move,
  type Rng,
  type Table,
  type view
} from './engine.ts'

export interface Style {
  loose: number
  push: number
  bluff: number
} // each roughly 0 to 1
export const STYLES: Style[] = [
  { loose: 0.5, push: 0.35, bluff: 0.05 },
  { loose: 0.8, push: 0.25, bluff: 0.08 },
  { loose: 0.3, push: 0.55, bluff: 0.12 }
]
type View = ReturnType<typeof view>

// Hides whatever is strongest: shows the two cards whose loss gives away the least.
export function choose(down: number[]): number[] {
  let show = [down[0], down[1]]
  let low = Infinity
  for (const a of down)
    for (const b of down)
      if (a < b) {
        const s = rank([a, b]).score
        if (s < low) {
          low = s
          show = [a, b]
        }
      }
  return show
}

// How often do I win if the unseen cards fall at random?
function chance(v: View, me: string, rng: Rng, tries: number) {
  const seats = v.hand!.seats.filter(s => !s.folded)
  const mine = seats.find(s => s.id === me)!
  const seen = new Set([...mine.down!, ...seats.flatMap(s => s.up)])
  const deck = Array.from({ length: 52 }, (_, i) => i).filter(c => !seen.has(c))
  let won = 0
  for (let k = 0; k < tries; k++) {
    let n = 0
    const draw = () => {
      const j = n + rng(deck.length - n)
      const c = deck[j]
      deck[j] = deck[n]
      deck[n++] = c
      return c
    }
    const full = (cards: number[]) => {
      const h = [...cards]
      while (h.length < 7) h.push(draw())
      return best(h).score
    }
    const my = full([...mine.down!, ...mine.up])
    if (seats.every(s => s === mine || full(s.up) < my)) won++
  }
  return won / tries
}

// People at a family table bet round numbers of chips.
const round = (n: number) =>
  n < 10
    ? Math.max(1, Math.round(n))
    : n < 50
      ? Math.round(n / 5) * 5
      : Math.round(n / 10) * 10
export function decide(
  v: View,
  me: string,
  style: Style,
  rng: Rng,
  tries = 90
): Move {
  const o = v.options!
  const h = v.hand!
  const s = h.seats.find(s => s.id === me)!
  const mine = v.players.find(p => p.id === me)!.chips
  const roll = () => rng(1000) / 1000
  const n = h.seats.filter(s => !s.folded).length
  const others = h.seats.filter(s => s.id !== me && !s.folded)
  // The more somebody puts in, the likelier it is that they have something. So a big bet makes a hand look worse than the cards
  // alone say, and a raise on top of a raise even more so.
  const raised =
    others.filter(s => s.last?.k === 'raise').length + (s.last ? 1 : 0)
  const cost = o.call / Math.max(1, mine)
  const dear = o.call / Math.max(4, h.sum)
  const p = chance(v, me, rng, tries)
  const felt =
    p *
    (1 - 0.16 * raised) *
    (1 - 0.3 * Math.min(1, dear)) *
    (1 - 0.25 * Math.min(1, cost * 1.4))
  const edge = felt - 1 / n
  // Betting: with a good hand, now and then without one, and hardly ever a third time in the same round.
  const keen =
    edge > 0.12
      ? 0.25 + style.push + edge
      : edge > 0.02
        ? style.push * 0.35
        : style.bluff
  if (o.max && raised < 3 && roll() < keen * 0.4 ** raised) {
    // A few chips at first, then up to about half of what's in the middle. Never much of their own stack unless the hand is very good.
    const want =
      h.street === 1
        ? 1 + rng(4) + (edge > 0.2 ? rng(5) : 0)
        : Math.max(2, h.sum * (0.15 + 0.35 * roll()))
    const most = mine * (felt > 0.88 ? 1 : felt > 0.75 ? 0.35 : 0.14)
    const to = Math.min(
      o.max,
      h.high + round(Math.min(want, Math.max(1, most - o.call)))
    )
    if (to >= o.min && to - s.bet <= Math.max(6, most))
      return { k: 'raise', to }
  }
  if (o.check) return { k: 'check' }
  // Calling: when it's cheap for what's in there. When it's most of what they have, only with a hand they'd be proud of.
  const price = o.call / (h.sum + o.call)
  const nerve = 0.1 * style.loose * (1 - Math.min(1, cost * 2))
  const proud = p > 0.7 + 0.1 * (1 - style.loose) - 0.05 * (n - 2)
  return cost < 0.3
    ? felt + nerve > price
      ? { k: 'call' }
      : { k: 'fold' }
    : proud && p * 0.85 > price
      ? { k: 'call' }
      : { k: 'fold' }
}

// How a bot does what it decided: the move itself, or first a chip it has to change, as a move of its own that everyone can see.
// If nobody can change for a raise, it raises less. If that can't be either, it calls, with too big a chip if it must.
export function carry(
  t: Table,
  id: string,
  move: Move
): { move: Move; change: Change | null } {
  const o = options(t, id)!
  const h = t.hand!
  const { has } = player(t, id)
  const black = h.street > 1
  if (move.k === 'raise') {
    for (let to = Math.min(move.to, o.max); to >= o.min; to--) {
      const n = to - h.seats[h.turn].bet
      const c = exact(has, n, black)
      const change = needs(t, id, n, black)
      if (c && raiseCanBeCalled(t, id, c))
        return { move: { k: 'raise', to, c }, change: null }
      if (change) return { move, change }
    }
    move = { k: o.check ? 'check' : 'call' }
  }
  if (move.k === 'call') {
    const pay = owes(t, id)!
    const change = needs(t, id, o.call, black) ?? pay.change
    if (!pay.c && !change) return { move: { k: 'fold' }, change: null }
    return { move, change }
  }
  return { move, change: null }
}
