// What you could say right now. A button is there only while what it says can be said.
import { exact, plus, worth, type Change, type Chips } from '../../engine.ts'
import { fromWon } from '../state/grip.ts'
import type { TableState } from '../state/state.ts'
import { act, type Exchange, type Say } from '../talk/talk.ts'
import {
  between,
  isYourTurn,
  personOf,
  seatOf,
  type Said
} from '../things/said.ts'
import { cardsIn, chipsIn, count } from '../things/thing.ts'
import { bet, type Offer } from '../things/offers.ts'
import { callRemainder } from '../things/call.ts'
import { exchangeOf, offeredAt } from '../state/target.ts'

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
    | 'start over'
  /** The worth it names: what a call costs, what a raise goes to. */
  n?: number
  /** For a raise: what it's raised from. */
  high?: number
  /** For an exchange: with whom ('pot' is the heap), and what for what. */
  exchange?: { with: string; give: Chips; get: Chips }
  says: Say
  /** Where it stands: folding at the left, what goes on in the middle, all in at the right. */
  side: 'left' | 'middle' | 'right'
}

export type Now = Pick<TableState, 'table' | 'quiet' | 'things'>
export function buttons(s: Now): Button[] {
  const { table } = s
  if (!table || s.quiet) return []
  if (mustStartOver(table))
    return [{ is: 'start over', says: { t: 'start over' }, side: 'middle' }]
  if (table.deal) {
    const is = between(table) && table.hands ? 'next hand' : 'deal'
    return [{ is, says: { t: 'deal' }, side: 'middle' }]
  }
  const cards = cardsIn(s.things, 'spots').map(c => c.face)
  const seat = seatOf(table, table.me)
  if (cards.length === 2 && seat && !seat.ready) {
    const says: Say = { t: 'pick', cards: cards.map(face => face!) }
    return [{ is: 'show', says, side: 'middle' }]
  }
  if (!table.options || !isYourTurn(table)) return []
  const fold: Button = {
    is: 'fold',
    says: act(table, { k: 'fold' }),
    side: 'left'
  }
  return [fold, main(s), allIn(s)].filter(b => b !== null)
}

/** Somebody has every chip, or you have none and nobody can lend you any. */
const mustStartOver = (table: Said) =>
  between(table) && (!!table.all || !personOf(table, table.me!)?.chips)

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
    return offer.does === 'bet' ? betButton(table, offer) : null
  }
  if (o.check) return { is: 'check', says: act(table, { k: 'check' }), side }
  const own = personOf(table, table.me!)!
  const payable = exact(own.has, o.call, table.hand!.street > 1)
  const change = payable ? null : changeButton(s)
  if (change) return change
  const is = o.call === own.chips ? 'all in' : 'call'
  return { is, n: o.call, says: act(table, { k: 'call' }), side }
}

/** One of your chips is too big for what you owe, so it has to be changed first. */
function changeButton({ table, things }: Now): Button | null {
  const laid = count(chipsIn(things, 'cloth'))
  const has = plus(personOf(table!, table!.me!)!.has, laid, -1)
  const [black, red] = table!.changes
  const choices = [table!.pay?.change, has[1] ? red : black, red, black]
  const isYours = (change: Change | null | undefined) =>
    !!change && change.give.every((n, i) => n <= has[i])
  const change = choices.find(isYours)
  if (!change) return null
  const { k, who, give, get } = change
  return exchangeButton({
    t: 'exchange',
    with: who,
    c: give,
    back: get,
    by: [k]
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
  return { is, n: offer.move.to, high: table.hand!.high, says, side }
}

/** While you hold a chip over a committing place, these words say what releasing there would mean. */
export function dropButton(s: TableState): Button | null {
  const { table, hand, target } = s
  if (!table || !hand?.moved || !target) return null
  const offer = offeredAt(s, target.place)
  if (offer.does === 'bet') return betButton(table, offer)
  const won = fromWon(hand)
  if (offer.does === 'lend')
    return {
      is: 'lend',
      n: worth(offer.chips),
      says: { t: 'lend', to: offer.to, c: offer.chips, fromWon: won },
      side: 'middle'
    }
  if (offer.does === 'exchange') return exchangeButton(exchangeOf(offer, won))
  return null
}

/** The words for an exchange, while it's offered and after you let go for it. */
export function exchangeButton(says: Exchange): Button {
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
  return {
    is: 'all in',
    n: max - on,
    says: act(table, { k: 'raise', to: max, c: chips }),
    side: 'right'
  }
}
