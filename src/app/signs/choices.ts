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
import type { Saying } from './buttons.ts'
import { youChoose } from './lit.ts'
import { cardsIn, chipsIn, count } from '../things/thing.ts'
import { bet, type Offer } from '../things/offers.ts'
import { callRemainder } from '../things/call.ts'
import { exchangeOf, offeredAt } from '../state/target.ts'

/** Something you could say: the words on its button, and what the table hears. */
export interface Choice {
  says: Saying
  hears: Say
  side: 'left' | 'middle' | 'right'
}

export type Now = Pick<TableState, 'table' | 'quiet' | 'things'>
export function choices(s: Now): Choice[] {
  const { table } = s
  if (!table || s.quiet) return []
  if (mustStartOver(table))
    return [
      { says: { is: 'start over' }, hears: { t: 'start over' }, side: 'middle' }
    ]
  if (table.deal) {
    const is = between(table) && table.hands ? 'next hand' : 'deal'
    return [{ says: { is }, hears: { t: 'deal' }, side: 'middle' }]
  }
  const cards = cardsIn(s.things, 'spots').flatMap(c =>
    c.face === null ? [] : [c.face]
  )
  if (cards.length === 2 && youChoose(table)) {
    const hears: Say = { t: 'pick', cards }
    return [{ says: { is: 'show these two' }, hears, side: 'middle' }]
  }
  if (!table.options || !isYourTurn(table)) return []
  const fold: Choice = {
    says: { is: 'fold' },
    hears: act(table, { k: 'fold' }),
    side: 'left'
  }
  return [fold, main(s), allIn(s)].filter(b => b !== null)
}

/** Somebody has every chip, or you have none and nobody can lend you any. */
const mustStartOver = (table: Said) =>
  between(table) &&
  (!!table.all || (!!table.nobodyLends && !personOf(table, table.me!)?.chips))

/** The button in the middle names what lies on your cloth. */
function main(s: Now): Choice | null {
  const table = s.table!
  const o = table.options!
  const laid = count(chipsIn(s.things, 'cloth'))
  const n = worth(laid)
  const side = 'middle'
  if (n && n < o.call) return restOfCall(table, laid) ?? changeChoice(s)
  if (n) {
    const offer = bet(table, laid)
    return offer.does === 'bet' ? betChoice(table, offer) : null
  }
  if (o.check)
    return { says: { is: 'check' }, hears: act(table, { k: 'check' }), side }
  const own = personOf(table, table.me!)!
  const payable = exact(own.has, o.call, table.hand!.street > 1)
  const change = payable ? null : changeChoice(s)
  if (change) return change
  const is = o.call === own.chips ? 'all in' : 'call'
  return { says: { is, n: o.call }, hears: act(table, { k: 'call' }), side }
}

/** One of your chips is too big for what you owe, so it has to be changed first. */
function changeChoice({ table, things }: Now): Choice | null {
  const laid = count(chipsIn(things, 'cloth'))
  const has = plus(personOf(table!, table!.me!)!.has, laid, -1)
  const [black, red] = table!.changes
  const choices = [table!.pay?.change, has[1] ? red : black, red, black]
  const isYours = (change: Change | null | undefined) =>
    !!change && change.give.every((n, i) => n <= has[i])
  const change = choices.find(isYours)
  if (!change) return null
  const { k, who, give, get } = change
  return exchangeChoice(table!, {
    t: 'exchange',
    with: who,
    c: give,
    back: get,
    by: [k]
  })
}

/** The same word for the actual wager, whether it's on the cloth or on its way to the bet spot. */
function betChoice(
  table: Said,
  offer: Extract<Offer, { does: 'bet' }>
): Choice {
  const n = worth(offer.chips)
  const hears = act(table, offer.move)
  const { high } = table.hand!
  const says = (): Saying => {
    if (n === personOf(table, table.me!)!.chips) return { is: 'all in', n }
    if (offer.move.k !== 'raise') return { is: 'call', n }
    const { to } = offer.move
    return high ? { is: 'raise', from: high, to } : { is: 'bet', n: to }
  }
  return { says: says(), hears, side: 'middle' }
}

/** While you hold a chip over a committing place, these words say what releasing there would mean. */
export function dropChoice(s: TableState): Choice | null {
  const { table, hand, target } = s
  if (!table || !hand?.moved || !target) return null
  const offer = offeredAt(s, target.place)
  if (offer.does === 'bet') return betChoice(table, offer)
  const won = fromWon(hand)
  if (offer.does === 'lend')
    return {
      says: { is: 'lend', n: worth(offer.chips) },
      hears: { t: 'lend', to: offer.to, c: offer.chips, fromWon: won },
      side: 'middle'
    }
  if (offer.does === 'exchange')
    return exchangeChoice(table, exchangeOf(offer, won))
  return null
}

/** The words for an exchange, while it's offered and after you let go for it. */
export function exchangeChoice(table: Said, hears: Exchange): Choice {
  const { with: other, c: give, back: get } = hears
  const name = personOf(table, other)?.name
  return { says: { is: 'exchange', name, give, get }, hears, side: 'middle' }
}

/** Too little lies there for a call, so the button brings what's missing. */
function restOfCall(table: Said, laid: Chips): Choice | null {
  const { call } = table.options!
  const rest = callRemainder(table, laid, call)
  if (!rest) return null
  const hears = act(table, { k: 'call', c: plus(laid, rest) })
  return { says: { is: 'call', n: call }, hears, side: 'middle' }
}

/** All you have, or as much as anybody else could still match. */
function allIn(s: Now): Choice | null {
  const table = s.table!
  const { max, call } = table.options!
  const me = personOf(table, table.me!)!
  if (table.hand!.street < 2 || !max || call >= me.chips) return null
  const on = seatOf(table, me.id)!.bet
  const laid = worth(count(chipsIn(s.things, 'cloth')))
  const chips = exact(me.has, max - on)
  if (!chips || laid >= max - on) return null
  return {
    says:
      max - on === me.chips
        ? { is: 'all in', n: max - on }
        : table.hand!.high
          ? { is: 'raise', from: table.hand!.high, to: max }
          : { is: 'bet', n: max },
    hears: act(table, { k: 'raise', to: max, c: chips }),
    side: 'right'
  }
}
