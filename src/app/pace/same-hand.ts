// What happens within one hand: somebody acts, the next card comes, and the end.
import { exact, NONE, plus, worth } from '../../engine.ts'
import { taken } from '../../stack-layout.ts'
import {
  visiblePaid,
  type HandSaid,
  type Said,
  type SeatSaid
} from '../things/said.ts'
import { changedColumns } from '../things/stack-places.ts'
import { noBets, swapped } from './new-hand.ts'
import { step, type Step } from './step.ts'
import { gatherPaid, pinPaid } from './refund.ts'

// Long enough to see it happen and take it in, even while half listening to somebody on the phone.
const READ = { check: 700, fold: 500, call: 650, bet: 750, raise: 900 }
const ALL_IN = 1300
const HANDS = 2200 // to read everybody's hand before the pile moves

const withHand = (t: Said, h: Partial<HandSaid>): Said => ({
  ...t,
  hand: { ...t.hand!, ...h }
})

/** The table right after somebody's move, before the turn passes on. */
export function acted(
  was: Said,
  did: NonNullable<HandSaid['did']>
): Step[] | null {
  const pinned = pinPaid(was)
  if (!pinned) return null
  was = pinned
  const out: Step[] = []
  const read = did.allin ? ALL_IN : READ[did.k]
  let last = was
  const own = was.hand!.seats.find(s => s.id === did.id)
  const actor = was.players.find(p => p.id === did.id)
  if (!own || !actor || !did.c.every((n, i) => n >= 0 && n <= actor.has[i]))
    return null
  const loose = visiblePaid(was.hand!).places.get('heap') ?? NONE
  const pot = plus(plus(was.hand!.pot, did.c), did.back, -1)
  const net = plus(did.c, did.back, -1)
  if (worth(net) !== did.bet - own.bet) return null
  let put = did.put ?? plus(own.put, net)
  let paid = net
  if (worth(did.back)) {
    // If the loose heap can make exactly the change and the new chips on
    // the paid spot, show the exchange before paying those chips.
    const more = did.put
      ? plus(did.put, own.put, -1)
      : exact(plus(loose, did.back, -1), worth(net))
    const get = more && plus(did.back, more)
    if (
      more &&
      get &&
      more.every(n => n >= 0) &&
      get.every((n, i) => n <= loose[i] && (!n || !did.c[i]))
    ) {
      const swap = swapped(was, did.id, 'pot', did.c, get, did.source)
      out.push(step('exchange', swap, 300))
      last = out[0].table
      paid = more
      put = did.put ?? plus(own.put, paid)
    } else if (!did.put) return null
    // Otherwise the recorded mix describes the accepted payment directly:
    // change can come from the actor's own paid spot as well as the heap.
  }
  const h = last.hand!
  const left = h.seats
    .filter(s => s.id !== did.id)
    .reduce((c, s) => plus(c, s.put, -1), plus(pot, put, -1))
  if (worth(put) !== did.bet || [...put, ...left].some(n => n < 0)) return null
  const leads = did.k === 'bet' || did.k === 'raise'
  const seat = (s: SeatSaid): SeatSaid =>
    s.id !== did.id
      ? s
      : {
          ...s,
          last: did,
          bet: did.bet,
          put,
          paid: s.paid + worth(net),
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
      pot,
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

/** An already accepted last answer can gather the other matched spots to
 * make the required exchange, then pay the exact call and collect its spot. */
export function closedCall(
  was: Said,
  did: NonNullable<HandSaid['closedCall']>
): Step[] | null {
  const pinned = pinPaid(was)
  const closing = did.closing
  if (!pinned || !closing || did.k !== 'call') return null
  const owner = pinned.hand!.seats.find(s => s.id === did.id)
  const actor = pinned.players.find(p => p.id === did.id)
  const { give, get } = closing.exchange
  const exchangeSource = closing.exchange.source ?? did.source
  const paymentSource = closing.paymentSource
  if (
    !owner ||
    !actor ||
    worth(give) !== worth(get) ||
    (exchangeSource && taken(exchangeSource).join() !== give.join()) ||
    (paymentSource && taken(paymentSource).join() !== closing.payment.join()) ||
    !give.every((n, i) => n >= 0 && n <= actor.has[i])
  )
    return null
  const matched = gatherPaid(pinned, did.id, closing.gathered)
  if (!matched || matched.hand!.seats.some(s => s.id !== did.id && s.bet))
    return null
  const heap = visiblePaid(matched.hand!).places.get('heap') ?? NONE
  const net = plus(plus(give, closing.payment), get, -1)
  if (
    !get.every((n, i) => n >= 0 && n <= heap[i]) ||
    net.join() !== plus(did.c, did.back, -1).join() ||
    closing.put.join() !== did.put?.join() ||
    plus(owner.put, closing.payment).join() !== closing.put.join()
  )
    return null
  const changed = swapped(matched, did.id, 'pot', give, get, exchangeSource)
  const exchange = { ...changed, hand: { ...changed.hand!, closedCall: did } }
  const payment = acted(exchange, {
    ...did,
    c: closing.payment,
    back: NONE,
    source: paymentSource
  })
  if (!payment || payment.length !== 1) return null
  const paid = {
    ...payment[0].table,
    hand: { ...payment[0].table.hand!, did, closedCall: did }
  }
  return [
    ...(closing.gathered.length ? [step('gather', matched, 150)] : []),
    { ...step('exchange', exchange, 300), explicitExchange: true },
    { ...payment[0], table: paid },
    gathered(paid)
  ]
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

  // The refund was played when the betting ended. Its private swaps are also
  // present at the front of the result's list, before the award swaps.
  if (hand.back) swaps.splice(0, hand.back.swaps.length)
  if (table.hand!.seats.some(s => s.bet)) add(gathered(table))

  // Everybody's cards turn over at once and lie there to be read. No chip of the pile moves before that.
  const read = { ...hand, pot: table.hand!.pot, over: { ...over, got: {} } }
  add(step('turn', { ...table, hand: read }, over.showdown ? HANDS : 500))
  swaps.forEach(swap)
  add(step('win', now, 300))
  return out
}
