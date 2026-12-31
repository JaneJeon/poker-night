// What happens within one hand: somebody acts, the next card comes, and the end.
import { exact, NONE, plus, worth, type Chips } from '../../engine.ts'
import type { HandSaid, Said, SeatSaid } from '../things/said.ts'
import { noBets, swapped } from './new-hand.ts'
import { step, type Step } from './step.ts'

// Long enough to see it happen and take it in, even while half listening to somebody on the phone.
const READ = { check: 700, fold: 500, call: 650, bet: 750, raise: 900 }
const ALL_IN = 1300
const HANDS = 2200 // to read everybody's hand before the pile moves

const withHand = (t: Said, h: Partial<HandSaid>): Said => ({
  ...t,
  hand: { ...t.hand!, ...h }
})

/** The table right after somebody's move, before the turn passes on. */
export function acted(was: Said, did: NonNullable<HandSaid['did']>): Step[] {
  const out: Step[] = []
  const read = did.allin ? ALL_IN : READ[did.k]
  let last = was
  let paid = did.c
  // Too big a chip is two acts: first it's changed with the pile, and then the call is paid.
  if (worth(did.back)) {
    const n = worth(did.c) - worth(did.back)
    const heap = plus(plus(was.hand!.pot, did.c), did.back, -1)
    paid = exact(heap, n) ?? NONE
    const swap = swapped(was, did.id, 'pot', did.c, plus(did.back, paid))
    out.push(step('exchange', swap, 300))
    last = out[0].table
  }
  const h = last.hand!
  const leads = did.k === 'bet' || did.k === 'raise'
  const seat = (s: SeatSaid): SeatSaid =>
    s.id !== did.id
      ? s
      : {
          ...s,
          last: did,
          bet: did.bet,
          put: plus(s.put, paid),
          folded: did.k === 'fold'
        }
  const table = withHand(
    {
      ...last,
      players: last.players.map(p =>
        p.id === did.id
          ? { ...p, has: plus(p.has, paid, -1), chips: p.chips - worth(paid) }
          : p
      )
    },
    {
      pot: plus(h.pot, paid),
      did,
      turn: null,
      high: Math.max(h.high, did.bet),
      by: leads ? did.id : h.by,
      seats: h.seats.map(seat)
    }
  )
  const act = did.k === 'check' ? 'say' : did.k === 'fold' ? 'fold' : 'bet'
  out.push(step(act, table, read))
  return out
}

const gathered = (t: Said) =>
  step('gather', withHand(t, { seats: noBets(t.hand!.seats) }), 150)

/** The dealer deals: this round's bets join the heap, and one card comes for everyone. */
export function cardComes(last: Said, now: Said): Step[] {
  const { pot } = last.hand!
  const table = {
    ...now,
    dealer: now.hand!.over ? last.dealer : now.dealer,
    players: last.players,
    hand: { ...now.hand!, pot, over: null, turn: null }
  }
  return [gathered(last), step('card', table, 450)]
}

/** The hand is over: the cards first, then the chips. */
export function theEnd(last: Said, now: Said): Step[] {
  const hand = now.hand!
  const over = hand.over!
  // The chips nobody matched have gone home by now, and what was exchanged for that is first in this list.
  const swaps = over.swaps.slice(hand.back?.swaps.length)
  const out: Step[] = []
  let table = last
  const add = (step: Step) => {
    out.push(step)
    table = step.table
  }
  if (table.hand!.seats.some(s => s.bet)) add(gathered(table))

  // Everybody's cards turn over at once and lie there to be read. No chip of the pile moves before that.
  const read = { ...hand, pot: table.hand!.pot, over: { ...over, got: {} } }
  add(step('turn', { ...table, hand: read }, over.showdown ? HANDS : 500))
  for (const swap of swaps) add(changedInPile(table, swap))
  // The winner first receives the pile, then takes the same deck from its holder.
  add(step('win', { ...now, dealer: table.dealer }, 300))
  if (table.dealer !== now.dealer) add(step('deck', now, 0))
  return out
}

const has = (chips: Chips, some: Chips) => some.every((n, i) => n <= chips[i])

type Swap = NonNullable<HandSaid['back']>['swaps'][number]
const changedInPile = (table: Said, { who, give, get }: Swap) =>
  step('exchange', swapped(table, who, 'pot', give, get), 250)

/** Chips nobody matched go home as soon as the betting is over, straight from where they stand. */
export function givenBack(
  last: Said,
  back: NonNullable<HandSaid['back']>
): Step[] {
  const out: Step[] = []
  let table = last
  for (const swap of back.swaps) {
    out.push(changedInPile(table, swap))
    table = out.at(-1)!.table
  }
  const { id, c, n } = back
  const own = (s: SeatSaid) => s.id === id
  const { pot, seats } = table.hand!
  const { put, bet } = seats.find(own)!
  // What lies in the middle and is nobody else's bet.
  const loose = seats
    .filter(s => !own(s))
    .reduce((left, s) => plus(left, s.put, -1), pot)
  if (!has(put, c) || !has(loose, put)) {
    // Too big a chip stands there, so it's changed with the heap first.
    const stays = exact(plus(loose, c, -1), bet - n) ?? NONE
    const small = { put: plus(stays, c) }
    const changed = seats.map(s => (own(s) ? { ...s, ...small } : s))
    table = withHand(table, { seats: changed })
    out.push(step('exchange', table, 250))
  }
  const seat = (s: SeatSaid): SeatSaid =>
    own(s) ? { ...s, bet: s.bet - n, put: plus(s.put, c, -1) } : s
  const players = table.players.map(p =>
    p.id === id ? { ...p, has: plus(p.has, c), chips: p.chips + n } : p
  )
  const given = withHand(
    { ...table, players },
    { pot: plus(pot, c, -1), back, seats: table.hand!.seats.map(seat) }
  )
  return [...out, step('back', given, 300)]
}
