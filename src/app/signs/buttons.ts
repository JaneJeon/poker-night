// What you could say right now. A button is there only while what it says can be said.
import { exact, plus, worth, type Change, type Chips } from '../../engine.ts'
import { nextQuotedChange } from '../../exchange.ts'
import { fromWon } from '../state/grip.ts'
import type { TableState } from '../state/state.ts'
import { act, type Say } from '../talk/talk.ts'
import {
  between,
  canDealFromView,
  isYourTurn,
  personOf,
  seatOf,
  type Said
} from '../things/said.ts'
import { cardsIn, chipsIn, count } from '../things/thing.ts'
import {
  bet,
  exchangeActor,
  exchangeRequest,
  type Offer
} from '../things/offers.ts'
import { callRemainder } from '../things/call.ts'
import { stackSource } from '../things/stack-places.ts'
import { offeredAt } from '../state/target.ts'

export interface Button {
  is:
    | 'deal'
    | 'next hand'
    | 'show'
    | 'fold'
    | 'check'
    | 'call'
    | 'bet'
    | 'raise'
    | 'all in'
    | 'exchange'
    | 'lend'
  /** The worth it names: what a call costs, what a raise goes to. */
  n?: number
  /** For an exchange: with whom ('pot' is the heap), and what for what. */
  exchange?: { with: string; give: Chips; get: Chips }
  /** An already accepted final call may change with the collected pile first. */
  closing?: { give: Chips; get: Chips; back: Chips }
  says: Say
  /** Where it stands: folding at the left, what goes on in the middle, all in at the right. */
  side: 'left' | 'middle' | 'right'
}

export type Now = Pick<TableState, 'table' | 'quiet' | 'things'> &
  Partial<Pick<TableState, 'exchangeReady' | 'pendingExchange'>>
export function buttons(s: Now): Button[] {
  const { table } = s
  if (!table || s.quiet) return []
  if (canDealFromView(table)) {
    const is = between(table) && table.hands ? 'next hand' : 'deal'
    return [{ is, says: { t: 'deal', v: table.v }, side: 'middle' }]
  }
  const chosen = cardsIn(s.things, 'spots').map(c => c.face!)
  if (chosen.length === 2 && table.hand) {
    const { no, n } = table.hand
    const says: Say = { t: 'pick', cards: chosen, no, n }
    return [{ is: 'show', says, side: 'middle' }]
  }
  if (!isYourTurn(table) || !table.options) return []
  const fold: Button = {
    is: 'fold',
    says: act(table, { k: 'fold' }),
    side: 'left'
  }
  return [fold, main(s), allIn(s)]
    .filter(b => b !== null)
    .flatMap(b => paymentSource(s, b) ?? [])
}

/** Keep laid choices in their columns and use the room's default for the rest of the exact payment. */
function paymentSource(s: Now, button: Button): Button | null {
  const say = button.says
  const table = s.table!
  if (say.t !== 'act' || (say.move.k !== 'call' && say.move.k !== 'raise'))
    return button
  const move = say.move
  const chips = move.c ?? (move.k === 'call' ? table.pay?.c : undefined)
  if (!chips) return button
  const staged = chipsIn(s.things, 'cloth')
  const selected = ['black', 'red', 'white'].flatMap((kind, i) =>
    staged.filter(c => c.kind === kind).slice(0, chips[i])
  )
  const source = stackSource(table, selected, chips)
  if (source === null) return null
  return source
    ? { ...button, says: { ...say, move: { ...move, c: chips, source } } }
    : button
}

/** The button in the middle names what lies on your cloth. */
function main(s: Now): Button | null {
  const table = s.table!
  const o = table.options!
  const laid = count(chipsIn(s.things, 'cloth'))
  const n = worth(laid)
  const side = 'middle'
  if (n && n < o.call) return restOfCall(table, laid) ?? changeButton(s)
  if (n) {
    const offer = bet(table, laid)
    if (offer.does !== 'bet') return null
    return betButton(table, offer)
  }
  if (o.check) return { is: 'check', says: act(table, { k: 'check' }), side }
  const own = personOf(table, table.me!)!.has
  let chips = exact(own, o.call, table.hand!.street > 1)
  let closing: Button['closing']
  if (!chips) {
    const pay = table.pay
    // The authoritative closing payment has already ruled out an ordinary
    // named exchange. An unrelated generic quote must not hide this Call.
    const change = pay?.closing && !pay.change ? null : changeButton(s)
    if (change) return change
    // Keep the existing legal payment with change when no safe quoted change exists.
    if (
      !pay?.c ||
      pay.n !== o.call ||
      worth(pay.c) - worth(pay.back) !== o.call ||
      pay.c.some((n, i) => n > own[i]) ||
      (table.hand!.street === 1 && pay.c[0])
    )
      return null
    chips = pay.c
    if (pay.closing && !pay.change)
      closing = { ...pay.closing.exchange, back: pay.back }
  }
  const everything = o.call === personOf(table, table.me!)!.chips
  const says = act(table, { k: 'call', c: chips })
  return {
    is: everything ? 'all in' : 'call',
    n: o.call,
    says,
    side,
    ...(closing ? { closing } : {})
  }
}

/** Choose one safe exchange from the table's offers. Laid and carried chips are still yours, but aren't in the stacks. */
function changeButton(s: Now): Button | null {
  if (
    s.exchangeReady === false ||
    (s.pendingExchange && !s.pendingExchange.uncertain)
  )
    return null
  const table = s.table!
  const actor = exchangeActor(table)
  if (!actor) return null
  const unsaid = count([
    ...chipsIn(s.things, 'cloth'),
    ...chipsIn(s.things, 'fingers')
  ])
  const has = plus(personOf(table, actor.from)!.has, unsaid, -1)
  const fromStacks = (change: Change | null | undefined) =>
    change && change.give.every((n, i) => n <= has[i]) ? change : null
  const choice = nextQuotedChange(
    has,
    fromStacks(table.pay?.change),
    table.changes.map(fromStacks)
  )
  if (!choice) return null
  const { who, give, get, fromBets } = choice
  return exchangeButton({
    t: 'exchange',
    ...actor,
    with: who,
    c: give,
    back: get,
    no: table.hand?.no ?? null,
    ...(fromBets ? { fromBets } : {})
  })
}

/** The same word for the actual wager, whether it's on the cloth or on its way to the bet spot. */
function betButton(
  table: Said,
  offer: Extract<Offer, { does: 'bet' }>
): Button {
  const n = worth(offer.chips)
  const says = act(table, offer.move)
  const side = 'middle'
  if (n === personOf(table, table.me!)!.chips)
    return { is: 'all in', n, says, side }
  if (offer.move.k !== 'raise') return { is: 'call', n, says, side }
  const is = table.hand!.high ? 'raise' : 'bet'
  return { is, n: offer.move.to, says, side }
}

/** While you hold a chip over a committing place, these words say what releasing there would mean. */
export function dropButton(s: TableState): Button | null {
  const { table, hand, target } = s
  if (!table || !hand?.moved || !target) return null
  const offer = offeredAt(s, target.place)
  if (offer.does === 'bet') return betButton(table, offer)
  const won = fromWon(hand)
  const source = won !== undefined ? { fromWon: won } : {}
  if (offer.does === 'lend')
    return {
      is: 'lend',
      n: worth(offer.chips),
      says: { t: 'lend', to: offer.to, c: offer.chips, ...source },
      side: 'middle'
    }
  if (offer.does === 'exchange')
    return exchangeButton(exchangeRequest(offer, won !== undefined))
  return null
}

/** Display the exact request, whether it is an offer or has been released. */
export function exchangeButton(says: Extract<Say, { t: 'exchange' }>): Button {
  return {
    is: 'exchange',
    exchange: { with: says.with, give: says.c, get: says.back },
    says,
    side: 'middle'
  }
}

/** Too little lies there for a call, so the button brings what's missing. */
function restOfCall(table: Said, laid: Chips): Button | null {
  const { call } = table.options!
  const rest = callRemainder(table, laid, call)
  if (!rest) return null
  const says = act(table, { k: 'call', c: plus(laid, rest) })
  return { is: 'call', n: call, says, side: 'middle' }
}

/** All you have, or as much as anybody else could still match. */
function allIn(s: Now): Button | null {
  const table = s.table!
  const { max, call } = table.options!
  const me = personOf(table, table.me!)!
  if (table.hand!.street < 2 || !max || call >= me.chips) return null
  const on = seatOf(table, me.id)!.bet
  const laid = worth(count(chipsIn(s.things, 'cloth')))
  const chips = exact(me.has, max - on)
  if (!chips || laid >= max - on) return null
  const offer = bet(table, chips)
  if (offer.does !== 'bet' || offer.move.k !== 'raise') return null
  return {
    is: 'all in',
    n: max - on,
    says: act(table, offer.move),
    side: 'right'
  }
}
