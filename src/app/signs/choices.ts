// What you could say right now. A button is there only while what it says can be said.
import { worth } from '../../engine.ts'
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
import { cardsIn, chipsIn, count } from '../things/thing.ts'
import type { Offer } from '../things/offers.ts'
import {
  cappedWager,
  mainWager,
  wagerSaying,
  type WagerChoice
} from './wager.ts'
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
  const cards = cardsIn(s.things, 'spots').map(c => c.face)
  const seat = seatOf(table, table.me)
  if (cards.length === 2 && seat && !seat.ready) {
    const hears: Say = { t: 'pick', cards: cards.map(face => face!) }
    return [{ says: { is: 'show these two' }, hears, side: 'middle' }]
  }
  if (!table.options || !isYourTurn(table)) return []
  const fold: Choice = {
    says: { is: 'fold' },
    hears: act(table, { k: 'fold' }),
    side: 'left'
  }
  const selected = count(chipsIn(s.things, 'cloth'))
  return [
    fold,
    choice(table, mainWager(table, selected), 'middle'),
    choice(table, cappedWager(table, selected), 'right')
  ].filter(b => b !== null)
}

/** Somebody has every chip, or you have none and nobody can lend you any. */
const mustStartOver = (table: Said) =>
  between(table) && (!!table.all || !personOf(table, table.me!)?.chips)

function choice(
  table: Said,
  wager: WagerChoice | null,
  side: Choice['side']
): Choice | null {
  if (!wager) return null
  if ('change' in wager) {
    const { k, who, give, get } = wager.change
    return exchangeChoice(table, {
      t: 'exchange',
      with: who,
      c: give,
      back: get,
      by: [k]
    })
  }
  return { says: wager.says, hears: act(table, wager.move), side }
}

/** The same word on the button and on a chip held over a bet spot. */
function betChoice(
  table: Said,
  offer: Extract<Offer, { does: 'bet' }>
): Choice {
  const move = offer.move
  if (move.k === 'fold') throw Error('A bet cannot fold')
  return {
    says: wagerSaying(table, move),
    hears: act(table, move),
    side: 'middle'
  }
}

/** While you hold a chip over a committing place, these words say what releasing there would mean. */
export function dropChoice(s: TableState): Choice | null {
  const { table, hand, target } = s
  if (!table || !hand?.moved || !target?.place) return null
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
