// While you carry chips: which places would take them, and what would happen there.
import {
  canLendWithoutStranding,
  plus,
  raiseCanBeCalled,
  splitBets,
  worth,
  type Chips,
  type Move
} from '../../engine.ts'
import { gives } from '../../exchange.ts'
import type { QuotedExchange } from '../../wire.ts'
import type { StackSource } from '../../stack-layout.ts'
import { exchangeFor } from './exchange.ts'
import { limitFor, type Reason } from './limits.ts'
import type { ChipPlace } from './place.ts'
import { personOf, seatOf, wonBy, type Said } from './said.ts'
import { chipsIn, count, type Things } from './thing.ts'

export type Offer =
  | { does: 'home' }
  | { does: 'lay out' }
  | { does: 'bet'; move: Move; chips: Chips }
  | {
      does: 'exchange'
      with: string
      place: 'heap' | `stacks:${string}`
      gets: Chips
      give: Chips
      no: number | null
      from: string
      seq: number
      source?: StackSource
    }
  | { does: 'lend'; to: string; chips: Chips }
  | { does: 'nothing'; why: Reason | null }

/** Both the preview and release say the same exact quote. */
export function exchangeRequest(
  offer: Extract<Offer, { does: 'exchange' }>,
  fromWon: boolean
): QuotedExchange {
  return {
    t: 'exchange',
    from: offer.from,
    seq: offer.seq,
    with: offer.with,
    c: offer.give,
    back: offer.gets,
    no: offer.no,
    ...(offer.source ? { source: offer.source } : {}),
    ...(fromWon ? { fromWon: true } : {})
  }
}

/** A quote can only be offered when the table has supplied the occupant's sequence. */
export function exchangeActor(
  table: Said
): Pick<QuotedExchange, 'from' | 'seq'> | null {
  const { me, exchangeSeq: seq } = table
  return me && typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0
    ? { from: me, seq }
    : null
}

/** What letting go over this place would do. */
export function offerAt(
  place: ChipPlace,
  table: Said,
  things: Things,
  promised?: Extract<Offer, { does: 'exchange' }>,
  fromWon = false
): Offer {
  const me = table.me!
  const actor = exchangeActor(table)
  if (
    promised &&
    (!actor || promised.from !== actor.from || promised.seq !== actor.seq)
  )
    return { does: 'nothing', why: { why: 'table changed' } }
  if (place === `stacks:${me}`) return { does: 'home' }
  const held = count(chipsIn(things, 'fingers'))
  if (place === 'cloth') return layOut(table, held, onCloth(things))
  if (place === `bet:${me}`)
    return table.options
      ? bet(table, plus(held, onCloth(things)))
      : { does: 'nothing', why: null }
  if (place === 'heap') {
    if (table.options && !promised)
      return bet(table, plus(held, onCloth(things)))
    if (
      held[0] &&
      table.hand &&
      table.hand.street < 2 &&
      table.players.some(p => p.id !== me && gives(p.has, 0))
    )
      return { does: 'nothing', why: null }
    return table.hand && !table.hand.over
      ? exchange('heap', 'pot', things, held, table, promised, fromWon)
      : { does: 'nothing', why: null }
  }
  const [kind, other] = place.split(':')
  if (kind !== 'stacks') return { does: 'nothing', why: null }
  return personOf(table, other)?.chips
    ? exchange(`stacks:${other}`, other, things, held, table, promised, fromWon)
    : lend(table, other, held)
}
const onCloth = (things: Things) => count(chipsIn(things, 'cloth'))

/** Both what you hold and what lies there already have to be allowed together. */
function tooMuch(table: Said, chips: Chips): Reason | null | false {
  const limit = limitFor(table, chips[0] ? 'black' : 'white')
  if (!limit) return null
  return worth(chips) > limit.most && limit.why
}
function layOut(table: Said, held: Chips, there: Chips): Offer {
  if (!table.options) return { does: 'nothing', why: null }
  const why = tooMuch(table, plus(held, there))
  return why === false ? { does: 'lay out' } : { does: 'nothing', why }
}

/** A bet that says itself. Too little for a call is nothing, unless it's everything you have. */
export function bet(table: Said, chips: Chips): Offer {
  const o = table.options!
  const n = worth(chips)
  const why = tooMuch(table, chips)
  if (why !== false) return { does: 'nothing', why }
  const has = personOf(table, table.me!)!.has
  if (chips.some((n, i) => n > has[i]))
    return { does: 'nothing', why: { why: 'table changed' } }
  if (n < o.call && n < personOf(table, table.me!)!.chips)
    return { does: 'nothing', why: { why: 'more to call', n: o.call - n } }
  const to = seatOf(table, table.me)!.bet + n
  if (n > o.call && !raiseCanBeCalled(table, table.me!, chips))
    return {
      does: 'nothing',
      why: {
        why: 'unmatchable raise',
        n: to
      }
    }
  const move: Move =
    n <= o.call ? { k: 'call', c: chips } : { k: 'raise', to, c: chips }
  return { does: 'bet', move, chips }
}

function exchange(
  place: 'heap' | `stacks:${string}`,
  other: string,
  things: Things,
  held: Chips,
  table: Said,
  promised: Extract<Offer, { does: 'exchange' }> | undefined,
  fromWon: boolean
): Offer {
  const actor = exchangeActor(table)
  if (!actor) return { does: 'nothing', why: { why: 'table changed' } }
  const me = actor.from
  const no = table.hand?.no ?? null
  if (
    promised &&
    (promised.no !== no ||
      promised.with !== other ||
      promised.give.join() !== held.join())
  )
    return { does: 'nothing', why: whyNoExchange(held) }
  const mine = count(chipsIn(things, `stacks:${me}`))
  const displayed = count(chipsIn(things, place))
  const own = personOf(table, me)!.has
  const available = fromWon ? own : plus(own, wonBy(table, me), -1)
  if (!held.every((n, i) => n <= available[i]))
    return { does: 'nothing', why: whyNoExchange(held) }
  // An incomplete allocation includes paid chips in its remainder. It is not a loose heap.
  const paid = place === 'heap' ? splitBets(table.hand!) : null
  if (paid && !paid.complete)
    return { does: 'nothing', why: whyNoExchange(held) }
  const theirs = paid
    ? paid.left
    : plus(personOf(table, other)!.has, wonBy(table, other), -1)
  const found = exchangeFor(held, mine, theirs, promised?.gets)
  if (found && !found.gets.every((n, i) => n <= displayed[i]))
    return { does: 'nothing', why: whyNoExchange(held) }
  return found
    ? (promised ?? {
        does: 'exchange',
        with: other,
        place,
        give: held,
        gets: found.gets,
        no,
        ...actor
      })
    : { does: 'nothing', why: whyNoExchange(held) }
}
function whyNoExchange(held: Chips): Reason {
  if (held.filter(n => n).length > 1) return { why: 'one colour at a time' }
  if (held[2] % 10) return { why: 'ten whites make a red' }
  return { why: 'nobody can change it' }
}

/** Only to somebody without chips, only between people who aren't in the hand, and never all you have. */
function lend(table: Said, to: string, chips: Chips): Offer {
  const plays = (id: string) => {
    const seat = seatOf(table, id)
    return !!seat && !seat.folded && !table.hand?.over
  }
  const from = personOf(table, table.me!)!
  const recipient = personOf(table, to)
  if (!recipient || recipient.chips || plays(to) || plays(from.id))
    return { does: 'nothing', why: null }
  if (!worth(chips) || chips.some((n, i) => n > from.has[i]))
    return { does: 'nothing', why: { why: 'table changed' } }
  if (worth(chips) >= from.chips)
    return { does: 'nothing', why: { why: 'keep some for yourself' } }
  if (!canLendWithoutStranding(table, from.id, to, chips))
    return { does: 'nothing', why: { why: 'loan leaves call' } }
  return { does: 'lend', to, chips }
}
