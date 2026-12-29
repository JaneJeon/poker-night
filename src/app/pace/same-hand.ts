// What happens within one hand: somebody acts, the next card comes, and the end.
import { exact, NONE, plus, worth, type Chips } from '../../engine.ts'
import {
  betsOf,
  type HandSaid,
  type Said,
  type SeatSaid
} from '../things/said.ts'
import { changedColumns } from '../things/stack-places.ts'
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
    const swap = swapped(
      was,
      did.id,
      'pot',
      did.c,
      plus(did.back, paid),
      did.source
    )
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
          ? {
              ...p,
              has: plus(p.has, paid, -1),
              chips: p.chips - worth(paid),
              ...changedColumns(was, did.id, did.c, did.back, did.source)
            }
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
    players: last.players,
    hand: { ...now.hand!, pot, over: null, turn: null }
  }
  return [gathered(last), step('card', table, 450)]
}

/** The hand is over: the cards first, then the chips. */
export function theEnd(last: Said, now: Said): Step[] {
  const hand = now.hand!
  const over = hand.over!
  const swaps = [...over.swaps]
  const out: Step[] = []
  let table = last
  const add = (step: Step) => {
    out.push(step)
    table = step.table
  }
  const swap = ({ who, give, get }: (typeof swaps)[number]) =>
    add(step('exchange', swapped(table, who, 'pot', give, get), 250))

  // Chips nobody matched go home before the hands are read: off the bet spot if they still lie there, else out of the heap.
  if (over.back) {
    const spot = betsOf(table).get(`bet:${over.back.id}`)
    if (!has(spot ?? NONE, over.back.c)) add(gathered(table))
    while (swaps.length && !has(table.hand!.pot, over.back.c))
      swap(swaps.shift()!)
    add(step('back', backTo(table, over.back), 300))
  }
  if (table.hand!.seats.some(s => s.bet)) add(gathered(table))

  // Everybody's cards turn over at once and lie there to be read. No chip of the pile moves before that.
  const read = { ...hand, pot: table.hand!.pot, over: { ...over, got: {} } }
  add(step('turn', { ...table, hand: read }, over.showdown ? HANDS : 500))
  swaps.forEach(swap)
  add(step('win', now, 300))
  return out
}

const has = (chips: Chips, some: Chips) => some.every((n, i) => n <= chips[i])

type Back = NonNullable<NonNullable<HandSaid['over']>['back']>
function backTo(table: Said, { id, c, n }: Back): Said {
  const { pot, seats } = table.hand!
  const players = table.players.map(p =>
    p.id === id
      ? {
          ...p,
          has: plus(p.has, c),
          chips: p.chips + n,
          ...changedColumns(table, id, NONE, c)
        }
      : p
  )
  return withHand(
    { ...table, players },
    {
      pot: plus(pot, c, -1),
      seats: seats.map(s =>
        s.id === id && s.bet
          ? { ...s, bet: s.bet - n, put: plus(s.put, c, -1) }
          : s
      )
    }
  )
}
