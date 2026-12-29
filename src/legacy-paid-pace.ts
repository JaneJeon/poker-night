// The legacy renderer can show these chip moves in their actual order. They are
// derived from a complete visible paid allocation and the accepted action.
import { NONE, plus, worth, type Chips } from './engine.ts'

interface PaidSeat {
  id: string
  bet: number
  paid: number
  put?: Chips
}
interface PlayerChips {
  id: string
  chips: number
  has: Chips
}
export interface PaidPicture {
  pot: Chips
  seats: PaidSeat[]
  players: PlayerChips[]
}
interface ClosingCall {
  gathered: { id: string; c: Chips }[]
  exchange: { give: Chips; get: Chips }
  payment: Chips
  put: Chips
}
interface Payment {
  id: string
  bet: number
  c: Chips
  back: Chips
  put?: Chips
  closing?: ClosingCall
}
interface PrivateSwap {
  who: string
  give: Chips
  get: Chips
}
interface InternalExchange {
  after: number
  at: 'heap' | 'bet'
  with: string
  give: Chips
  get: Chips
}
export interface PaidRefund {
  id: string
  n: number
  c: Chips
  change?: Chips
  sourceUnknown?: true
  swaps: PrivateSwap[]
  gathered?: { id: string; c: Chips }[]
  exchanges?: InternalExchange[]
}
export interface PaidMoment {
  picture: PaidPicture
  exchange: boolean
  payment?: true
}

const valid = (c: Chips) => c.every(n => Number.isSafeInteger(n) && n >= 0)
const has = (from: Chips, take: Chips) =>
  valid(take) && take.every((n, i) => n <= from[i])
const trade = (from: Chips, give: Chips, get: Chips) =>
  plus(plus(from, give, -1), get)
const same = (a: Chips, b: Chips) => a.every((n, i) => n === b[i])

// Only use the displayed split when every paid spot is represented. A missing
// allocation cannot establish the origin of a refund or the chips of a peer.
function loose(picture: PaidPicture): Chips | null {
  let left = picture.pot
  if (!valid(left)) return null
  for (const seat of picture.seats) {
    const put = seat.put ?? NONE
    if (worth(put) !== seat.bet || !has(left, put)) return null
    left = plus(left, put, -1)
  }
  return left
}

export function paidAction(
  before: PaidPicture,
  did: Payment
): PaidPicture | null {
  if (did.closing || !loose(before)) return null
  const actor = before.players.find(p => p.id === did.id)
  const spot = before.seats.find(s => s.id === did.id)
  if (!actor || !spot || !has(actor.has, did.c) || !valid(did.back)) return null
  const net = worth(did.c) - worth(did.back)
  if (spot.bet + net !== did.bet) return null
  // Old views may lack the accepted allocation. The direct net mix is usable
  // only if it fits the existing visible paid spot and leaves a valid heap.
  const put = did.put ?? trade(spot.put ?? NONE, did.back, did.c)
  if (!valid(put) || worth(put) !== did.bet) return null
  const next = {
    pot: trade(before.pot, did.back, did.c),
    seats: before.seats.map(s =>
      s.id === did.id ? { ...s, bet: did.bet, paid: s.paid + net, put } : s
    ),
    players: before.players.map(p =>
      p.id === did.id
        ? { ...p, has: trade(p.has, did.c, did.back), chips: p.chips - net }
        : p
    )
  }
  return loose(next) && next.players.every(p => valid(p.has)) ? next : null
}

function gather(picture: PaidPicture, spots: { id: string; c: Chips }[]) {
  const ids = new Set(spots.map(s => s.id))
  if (
    ids.size !== spots.length ||
    spots.some(({ id, c }) => {
      const seat = picture.seats.find(s => s.id === id)
      return !seat || !seat.bet || !valid(c) || !same(seat.put ?? NONE, c)
    })
  )
    return null
  return {
    ...picture,
    seats: picture.seats.map(s =>
      ids.has(s.id) ? { ...s, bet: 0, put: NONE } : s
    )
  }
}

// A saved, already accepted final call can need real heap change. The old
// gross payment is only a compatibility projection, not a physical move.
export function paidClosingCall(
  before: PaidPicture,
  did: Payment
): PaidMoment[] | null {
  const closing = did.closing
  if (!closing || !loose(before)) return null
  const {
    gathered,
    exchange: { give, get },
    payment,
    put
  } = closing
  const actor = before.players.find(p => p.id === did.id)
  const spot = before.seats.find(s => s.id === did.id)
  if (
    !actor ||
    !spot ||
    !gathered.length ||
    gathered.some(s => s.id === did.id) ||
    !has(actor.has, give) ||
    !valid(get) ||
    !valid(payment) ||
    !worth(give) ||
    worth(give) !== worth(get)
  )
    return null
  const net = plus(plus(give, payment), get, -1)
  if (
    !same(did.c, net.map(n => Math.max(0, n)) as Chips) ||
    !same(did.back, net.map(n => Math.max(0, -n)) as Chips) ||
    !same(put, plus(spot.put ?? NONE, payment)) ||
    !did.put ||
    !same(did.put, put) ||
    spot.bet + worth(payment) !== did.bet
  )
    return null
  const swept = gather(before, gathered)
  const heap = swept && loose(swept)
  if (
    !swept ||
    !heap ||
    !has(heap, get) ||
    swept.seats.some(s => s.id !== did.id && s.bet)
  )
    return null
  const exchanged = {
    ...swept,
    pot: trade(swept.pot, get, give),
    players: swept.players.map(p =>
      p.id === did.id ? { ...p, has: trade(p.has, give, get) } : p
    )
  }
  if (!loose(exchanged)) return null
  const paid = paidAction(exchanged, {
    id: did.id,
    bet: did.bet,
    c: payment,
    back: NONE,
    put
  })
  if (!paid) return null
  const collected = gather(paid, [{ id: did.id, c: put }])
  if (!collected || !loose(collected)) return null
  return [
    { picture: swept, exchange: false },
    { picture: exchanged, exchange: true },
    { picture: paid, exchange: false, payment: true },
    { picture: collected, exchange: false }
  ]
}

export function paidRefund(
  before: PaidPicture,
  back: PaidRefund
): PaidMoment[] | null {
  const change = back.change ?? NONE
  if (
    back.sourceUnknown ||
    !loose(before) ||
    !back.swaps ||
    back.n <= 0 ||
    !valid(change) ||
    worth(back.c) - worth(change) !== back.n
  )
    return null
  const moments: PaidMoment[] = []
  let picture = before
  const owner = () => picture.seats.find(s => s.id === back.id)
  const putFrom = (id: string) =>
    picture.seats.find(s => s.id === id)?.put ?? NONE
  const replacePut = (id: string, give: Chips, get: Chips) =>
    picture.seats.map(s =>
      s.id === id ? { ...s, put: trade(s.put ?? NONE, give, get) } : s
    )
  const remember = (next: PaidPicture, exchange: boolean) => {
    if (
      !loose(next) ||
      next.players.some(p => !valid(p.has) || worth(p.has) !== p.chips)
    )
      return false
    picture = next
    moments.push({ picture, exchange })
    return true
  }
  const gathered = back.gathered ?? []
  if (gathered.length) {
    if (gathered.some(s => s.id === back.id)) return null
    const swept = gather(picture, gathered)
    if (!swept || !remember(swept, false)) return null
  }
  const entries = back.exchanges ?? []
  if (
    entries.some(
      e =>
        !Number.isInteger(e.after) || e.after < 0 || e.after > back.swaps.length
    )
  )
    return null
  for (let n = 0; n <= back.swaps.length; n++) {
    for (const x of entries.filter(e => e.after === n)) {
      const other =
        x.at === 'heap' && x.with === 'pot'
          ? loose(picture)
          : x.at === 'bet' && x.with !== back.id
            ? putFrom(x.with)
            : null
      if (
        !other ||
        !owner() ||
        !has(putFrom(back.id), x.give) ||
        !has(other, x.get) ||
        !worth(x.give) ||
        worth(x.give) !== worth(x.get)
      )
        return null
      const seats = replacePut(back.id, x.give, x.get).map(s =>
        x.at === 'bet' && s.id === x.with
          ? { ...s, put: trade(s.put ?? NONE, x.get, x.give) }
          : s
      )
      if (!remember({ ...picture, seats }, true)) return null
    }
    const swap = back.swaps[n]
    if (swap) {
      const stack = picture.players.find(p => p.id === swap.who)
      if (
        !stack ||
        !owner() ||
        !has(stack.has, swap.give) ||
        !has(putFrom(back.id), swap.get) ||
        !worth(swap.give) ||
        worth(swap.give) !== worth(swap.get)
      )
        return null
      const next = {
        pot: trade(picture.pot, swap.get, swap.give),
        seats: replacePut(back.id, swap.get, swap.give),
        players: picture.players.map(p =>
          p.id === swap.who
            ? { ...p, has: trade(p.has, swap.give, swap.get) }
            : p
        )
      }
      if (!remember(next, true)) return null
    }
  }
  const spot = owner()
  const stack = picture.players.find(p => p.id === back.id)
  if (
    !spot ||
    !stack ||
    !has(stack.has, change) ||
    spot.bet < back.n ||
    spot.paid < back.n ||
    !has(spot.put ?? NONE, back.c)
  )
    return null
  const after = {
    pot: trade(picture.pot, back.c, change),
    seats: picture.seats.map(s =>
      s.id === back.id
        ? {
            ...s,
            put: trade(s.put ?? NONE, back.c, change),
            bet: s.bet - back.n,
            paid: s.paid - back.n
          }
        : s
    ),
    players: picture.players.map(p =>
      p.id === back.id
        ? { ...p, has: trade(p.has, change, back.c), chips: p.chips + back.n }
        : p
    )
  }
  return remember(after, worth(change) > 0) ? moments : null
}

export function samePaid(a: PaidPicture, b: PaidPicture) {
  return (
    same(a.pot, b.pot) &&
    a.players.length === b.players.length &&
    a.seats.length === b.seats.length &&
    a.players.every(p => {
      const next = b.players.find(q => q.id === p.id)
      return next && next.chips === p.chips && same(next.has, p.has)
    }) &&
    a.seats.every(s => {
      const next = b.seats.find(q => q.id === s.id)
      return (
        next &&
        s.bet === next.bet &&
        s.paid === next.paid &&
        same(s.put ?? NONE, next.put ?? NONE)
      )
    })
  )
}
