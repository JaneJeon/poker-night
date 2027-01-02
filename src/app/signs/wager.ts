// The amount you say and the chips you pay must come from the same choice.
import {
  plus,
  worth,
  type Change,
  type Chips,
  type Move
} from '../../engine.ts'
import { personOf, seatOf, type Said } from '../things/said.ts'
import { exactRemainder } from '../things/call.ts'
import type { Saying } from './buttons.ts'

type WagerMove = Extract<Move, { k: 'check' | 'call' | 'raise' }>
export type WagerChoice =
  { says: Saying; move: WagerMove } | { says: Saying; change: Change }

export type Payment =
  | { kind: 'raise'; pay: number }
  | { kind: 'call'; picked: number; extra: Chips }

/** A button quotes the same move it will send. A swap or call with change
 * must never promise a mix that cannot go straight into the bet. */
export function paymentFor(
  table: Said,
  move: Move,
  chosen: Chips
): Payment | undefined {
  const seat = seatOf(table, table.me)
  if (!seat || !table.options) return
  if (
    move.k === 'raise' &&
    seat.bet &&
    move.to - seat.bet < personOf(table, table.me!)!.chips
  )
    return { kind: 'raise', pay: move.to - seat.bet }
  if (move.k !== 'call' || !move.c || worth(move.c) !== table.options.call)
    return
  const extra = plus(move.c, chosen, -1)
  if (extra.some(n => n < 0)) return
  return { kind: 'call', picked: worth(chosen), extra }
}

export function wagerSaying(table: Said, move: WagerMove): Saying {
  if (move.k === 'check') return { is: 'check' }
  const n =
    move.k === 'call'
      ? table.options!.call
      : move.to - seatOf(table, table.me)!.bet
  if (n === personOf(table, table.me!)!.chips) return { is: 'all in', n }
  if (move.k === 'call') return { is: 'call', n }
  const { high } = table.hand!
  return high
    ? { is: 'raise', from: high, to: move.to }
    : { is: 'bet', n: move.to }
}

const saidWager = (table: Said, move: WagerMove): WagerChoice => ({
  says: wagerSaying(table, move),
  move
})

/** The main action honors each chosen chip, completing a call from what's still in the stacks. */
export function mainWager(table: Said, selected: Chips): WagerChoice | null {
  const o = table.options
  if (!o || !table.me) return null
  const me = personOf(table, table.me)!
  const n = worth(selected)
  const black = table.hand!.street > 1
  if (
    selected.some((c, i) => c < 0 || c > me.has[i]) ||
    (!black && selected[0])
  )
    return null
  if (n > o.call) {
    const to = seatOf(table, me.id)!.bet + n
    return to >= o.min && to <= o.max
      ? saidWager(table, { k: 'raise', to, c: selected })
      : null
  }
  if (o.check) return saidWager(table, { k: 'check' })
  const rest = exactRemainder(me.has, selected, o.call, black)
  if (rest) return saidWager(table, { k: 'call', c: plus(selected, rest) })

  const change = callChange(table, plus(me.has, selected, -1))
  if (change) {
    return {
      says: {
        is: 'exchange',
        name: personOf(table, change.who)?.name,
        give: change.give,
        get: change.get
      },
      change
    }
  }
  // Only a call with no chips chosen can use the table's alternative payment with change.
  const { pay } = table
  if (
    !n &&
    pay?.c &&
    pay.n === o.call &&
    worth(pay.c) - worth(pay.back) === o.call &&
    pay.c.every((c, i) => c >= 0 && c <= me.has[i])
  ) {
    return saidWager(table, { k: 'call', c: pay.c })
  }
  return null
}

function callChange(table: Said, left: Chips): Change | null {
  const [black, red] = table.changes
  return (
    [table.pay?.change, left[1] ? red : black, red, black].find(
      change => change && change.give.every((c, i) => c <= left[i])
    ) ?? null
  )
}

/** Offer the capped wager only if every selected chip can be part of it. */
export function cappedWager(table: Said, selected: Chips): WagerChoice | null {
  const o = table.options
  if (!o || !table.me) return null
  const me = personOf(table, table.me)!
  const n = o.max - seatOf(table, me.id)!.bet
  if (n <= o.call || n <= worth(selected)) return null
  const first = table.hand!.street === 1
  const rest = exactRemainder(me.has, selected, n, !first)
  if (!rest) return null
  const wager = saidWager(table, {
    k: 'raise',
    to: o.max,
    c: plus(selected, rest)
  })
  const { says } = wager
  return first && (says.is === 'bet' || says.is === 'raise')
    ? { ...wager, says: { ...says, max: true } }
    : wager
}
