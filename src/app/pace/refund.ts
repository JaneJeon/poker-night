import { NONE, plus, worth, type Chips } from '../../engine.ts'
import type { HandSaid, Said } from '../things/said.ts'
import { visiblePaid } from '../things/said.ts'
import { changedColumns } from '../things/stack-places.ts'
import { step, type Step } from './step.ts'

type Back = NonNullable<HandSaid['back']>
const has = (chips: Chips, some: Chips) =>
  some.every((n, i) => n >= 0 && n <= chips[i])

/** Pin the mixes that actually lay on the paid spots before changing any of them. */
export function pinPaid(table: Said): Said | null {
  const hand = table.hand!
  const { places, complete } = visiblePaid(hand)
  if (!complete) return null
  return {
    ...table,
    hand: {
      ...hand,
      seats: hand.seats.map(s => ({
        ...s,
        put: places.get(`bet:${s.id}`) ?? NONE
      }))
    }
  }
}

/** Collect only the recorded matched spots, retaining what each paid. */
export function gatherPaid(
  table: Said,
  owner: string,
  gathered: NonNullable<Back['gathered']>
): Said | null {
  const seats = [...table.hand!.seats]
  for (const spot of gathered) {
    const i = seats.findIndex(s => s.id === spot.id)
    const seat = seats[i]
    if (
      !seat ||
      seat.id === owner ||
      !seat.bet ||
      !has(seat.put, spot.c) ||
      worth(spot.c) !== seat.bet
    )
      return null
    seats[i] = { ...seat, bet: 0, put: NONE }
  }
  return { ...table, hand: { ...table.hand!, seats } }
}

/** The exchanges are from the unmatched owner's paid spot. The private swaps
 * name the holder of the change, and internal exchanges count those swaps. */
export function refunded(was: Said, back: Back): Step[] | null {
  if (back.sourceUnknown) return null
  const pinned = pinPaid(was)
  if (!pinned) return null
  let table = pinned
  const out: Step[] = []
  if (back.gathered?.length) {
    const gathered = gatherPaid(table, back.id, back.gathered)
    if (!gathered) return null
    table = gathered
    out.push(step('gather', table, 150))
  }
  const exchanges = back.exchanges ?? []
  let index = 0
  const exchange = (
    at: 'heap' | 'bet' | 'stacks',
    withId: string,
    give: Chips,
    get: Chips
  ) => {
    const h = table.hand!
    const owner = h.seats.find(s => s.id === back.id)
    const other = h.seats.find(s => s.id === withId)
    const person = table.players.find(p => p.id === withId)
    const stock =
      at === 'heap'
        ? visiblePaid(h).places.get('heap')
        : at === 'bet'
          ? other?.put
          : person?.has
    if (
      !owner ||
      !stock ||
      !has(owner.put, give) ||
      !has(stock, get) ||
      worth(give) !== worth(get) ||
      (at === 'bet' && withId === back.id)
    )
      return false
    table = {
      ...table,
      players: table.players.map(p =>
        at === 'stacks' && p.id === withId
          ? {
              ...p,
              has: plus(plus(p.has, get, -1), give),
              ...changedColumns(table, p.id, get, give)
            }
          : p
      ),
      hand: {
        ...h,
        pot: at === 'stacks' ? plus(plus(h.pot, give, -1), get) : h.pot,
        seats: h.seats.map(s =>
          s.id === back.id
            ? { ...s, put: plus(plus(s.put, give, -1), get) }
            : at === 'bet' && s.id === withId
              ? { ...s, put: plus(plus(s.put, get, -1), give) }
              : s
        )
      }
    }
    out.push({ ...step('exchange', table, 250), explicitExchange: true })
    return true
  }
  for (let i = 0; i <= back.swaps.length; i++) {
    while (exchanges[index]?.after === i) {
      const x = exchanges[index++]
      if (!exchange(x.at, x.with, x.give, x.get)) return null
    }
    const swap = back.swaps[i]
    if (swap && !exchange('stacks', swap.who, swap.get, swap.give)) return null
  }
  const h = table.hand!
  const owner = h.seats.find(s => s.id === back.id)
  const person = table.players.find(p => p.id === back.id)
  const change = back.change ?? NONE
  if (
    index !== exchanges.length ||
    !owner ||
    !has(owner.put, back.c) ||
    !person ||
    !has(person.has, change) ||
    worth(back.c) - worth(change) !== back.n ||
    owner.bet < back.n
  )
    return null
  table = {
    ...table,
    players: table.players.map(p =>
      p.id === back.id
        ? {
            ...p,
            has: plus(plus(p.has, change, -1), back.c),
            chips: p.chips + back.n,
            ...changedColumns(table, p.id, change, back.c)
          }
        : p
    ),
    hand: {
      ...h,
      back,
      pot: plus(plus(h.pot, back.c, -1), change),
      seats: h.seats.map(s =>
        s.id === back.id
          ? {
              ...s,
              bet: s.bet - back.n,
              paid: s.paid - back.n,
              put: plus(plus(s.put, back.c, -1), change)
            }
          : s
      )
    }
  }
  out.push(step('back', table, 300))
  return out
}
