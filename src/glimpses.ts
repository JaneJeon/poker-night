import { NONE, type Chips } from './engine.ts'

// A glimpse is only what one person can see another doing, and disappears if it is not renewed.
export const GLIMPSE_AGAIN = 450
const GLIMPSE_LIFE = 1_500

interface Moment {
  no: number
  n: number
  street?: number
  v?: number
}
interface Seen extends Moment {
  id: string
}
interface Table {
  me: string | null
  v: number
  news?: { n: number } | null
  players: { id: string; on: boolean; has: Chips }[]
  hand:
    | (Moment & {
        over?: unknown
        faceUp?: boolean
        seats: { id: string; folded: boolean; hidden?: number }[]
      })
    | null
}
interface Hold extends Seen {
  x: Chips
  atNews?: number
}
interface Look extends Seen {
  i: number[]
}
interface Glimpse<T> {
  value: T
  until: number
}

function current(value: Seen, table: Table | null) {
  if (!table) return false
  const hand = table.hand
  return (
    value.no === (hand?.no ?? 0) &&
    value.n === (hand?.n ?? 0) &&
    (value.street == null || value.street === (hand?.street ?? 0)) &&
    (value.v == null || value.v === table.v) &&
    value.id !== table.me &&
    table.players.some(p => p.id === value.id && p.on)
  )
}

export class Glimpses {
  private holds = new Map<string, Glimpse<Hold>>()
  private looks = new Map<string, Glimpse<Look>>()

  hold(value: Hold, table: Table | null, now: number) {
    const player = table?.players.find(p => p.id === value.id)
    if (
      !current(value, table) ||
      !player ||
      !Array.isArray(value.x) ||
      value.x.length !== 3 ||
      !value.x.every(
        (n, i) => Number.isInteger(n) && n >= 0 && n <= player.has[i]
      ) ||
      (value.atNews != null && value.atNews !== (table?.news?.n ?? 0))
    )
      return false
    return this.put(
      this.holds,
      value,
      value.x.some(n => n > 0),
      now
    )
  }

  look(value: Look, table: Table | null, now: number) {
    if (
      !current(value, table) ||
      !Array.isArray(value.i) ||
      !value.i.every(i => Number.isInteger(i) && i >= 0)
    )
      return false
    return this.put(this.looks, value, !!value.i.length, now)
  }

  private put<T extends Seen>(
    map: Map<string, Glimpse<T>>,
    value: T,
    active: boolean,
    now: number
  ) {
    const old = map.get(value.id)
    if (!active) return map.delete(value.id)
    map.set(value.id, { value, until: now + GLIMPSE_LIFE })
    return (
      !old ||
      old.until <= now ||
      JSON.stringify(old.value) !== JSON.stringify(value)
    )
  }

  held(id: string, table: Table, now: number): Chips {
    const value = this.holds.get(id)
    return value &&
      value.until > now &&
      current(value.value, table) &&
      (value.value.atNews == null ||
        value.value.atNews === (table.news?.n ?? 0)) &&
      value.value.x.every(
        (n, i) => n <= table.players.find(p => p.id === id)!.has[i]
      )
      ? value.value.x
      : NONE
  }

  looking(id: string, table: Table, now: number): number[] {
    const value = this.looks.get(id)
    const seat = table.hand?.seats.find(s => s.id === id)
    return value &&
      value.until > now &&
      current(value.value, table) &&
      seat &&
      !seat.folded &&
      !table.hand?.over &&
      !table.hand?.faceUp
      ? value.value.i.filter(i => i < (seat.hidden ?? 0))
      : []
  }

  // A table update may have taken the very chips that were held, or ended the hand.
  update(before: Table | null, after: Table, now: number) {
    if (before?.me !== after.me) return this.clear()
    for (const [id, glimpse] of this.holds) {
      const old = before?.players.find(p => p.id === id)
      const next = after.players.find(p => p.id === id)
      if (
        glimpse.until <= now ||
        !current(glimpse.value, after) ||
        !next ||
        (after.news?.n ?? 0) > (before?.news?.n ?? 0) + 1 ||
        glimpse.value.x.some((n, i) => n > 0 && old?.has[i] !== next.has[i])
      ) {
        this.holds.delete(id)
      } else if (glimpse.value.atNews != null) {
        // A known change to another colour does not move the chips still in the person's hand.
        glimpse.value = { ...glimpse.value, atNews: after.news?.n ?? 0 }
      }
    }
    for (const [id, glimpse] of this.looks) {
      if (
        glimpse.until <= now ||
        !current(glimpse.value, after) ||
        !this.looking(id, after, now).length
      )
        this.looks.delete(id)
    }
  }

  expire(now: number) {
    for (const [id, g] of this.holds) if (g.until <= now) this.holds.delete(id)
    for (const [id, g] of this.looks) if (g.until <= now) this.looks.delete(id)
  }

  nextExpiry() {
    return Math.min(
      ...[...this.holds.values(), ...this.looks.values()].map(g => g.until)
    )
  }

  clear() {
    this.holds.clear()
    this.looks.clear()
  }
}
