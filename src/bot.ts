// A practice opponent. It is handed the same view a person gets, so it can't see hidden cards.
import { best, exact, rank, swap, type Move, type Rng, type Table, type view } from './engine'

export interface Style { loose: number; push: number; bluff: number } // each roughly 0 to 1
export const STYLES: Style[] = [
  { loose: 0.5, push: 0.35, bluff: 0.05 },
  { loose: 0.8, push: 0.25, bluff: 0.08 },
  { loose: 0.3, push: 0.55, bluff: 0.12 },
]
type View = ReturnType<typeof view>

// Hides whatever is strongest: shows the two cards whose loss gives away the least.
export function choose(down: number[]): number[] {
  let show = [down[0], down[1]], low = Infinity
  for (const a of down) for (const b of down) if (a < b) {
    const s = rank([a, b]).score
    if (s < low) { low = s; show = [a, b] }
  }
  return show
}

// How often do I win if the unseen cards fall at random?
function chance(v: View, me: string, rng: Rng, tries: number) {
  const seats = v.hand!.seats.filter(s => !s.folded), mine = seats.find(s => s.id === me)!
  const seen = new Set([...mine.down!, ...seats.flatMap(s => s.up)])
  const deck = Array.from({ length: 52 }, (_, i) => i).filter(c => !seen.has(c))
  let won = 0
  for (let k = 0; k < tries; k++) {
    let n = 0
    const draw = () => { const j = n + rng(deck.length - n), c = deck[j]; deck[j] = deck[n]; deck[n++] = c; return c }
    const full = (cards: number[]) => { const h = [...cards]; while (h.length < 7) h.push(draw()); return best(h).score }
    const my = full([...mine.down!, ...mine.up])
    if (seats.every(s => s === mine || full(s.up) < my)) won++
  }
  return won / tries
}

export function decide(v: View, me: string, style: Style, rng: Rng, tries = 60): Move {
  const o = v.options!, h = v.hand!, roll = () => rng(1000) / 1000
  const n = h.seats.filter(s => !s.folded).length
  // Someone who raises probably has something, so every raise this round makes a bot more careful.
  const raises = h.seats.filter(s => s.id !== me && s.last?.k === 'raise').length + (h.high > 20 ? 1 : 0)
  const p = chance(v, me, rng, tries) * 0.82 ** raises, fair = 1 / n
  const strong = p > fair * 1.35 + 0.05
  const wants = roll() < (strong ? style.push + (p - fair) : style.bluff) * 0.4 ** raises
  if (wants && o.max) {
    const size = Math.round((h.sum + o.call) * (0.3 + 0.6 * roll()))
    // Most raises at a family table are small. Big ones need a hand.
    const to = Math.min(o.max, Math.max(o.min, h.high + (p > 0.75 || h.street === 3 ? size : Math.min(size, 1 + rng(10)))))
    if (o.check || p > o.call / (h.sum + o.call) || roll() < 0.3) return { k: 'raise', to }
  }
  if (o.check) return { k: 'check' }
  const price = o.call / (h.sum + o.call)
  return p + 0.12 * style.loose > price ? { k: 'call' } : { k: 'fold' }
}

// Changes chips with the case, one swap at a time, until an exact amount can be counted out. Only bots use this.
export function fit(t: Table, id: string, n: number, black = true) {
  for (;;) {
    const { has } = t.players.find(p => p.id === id)!
    if (exact(has, n, black)) return
    swap(t, id, has[1] && (has[1] * 10 + has[2] >= n || !has[0]) ? 1 : 0)
  }
}
