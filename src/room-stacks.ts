// The generation belongs to the room serialization, not to the game rules or individual chip IDs.
import * as E from './engine.ts'
import type { Message } from './room.ts'
import { atCurrentNews, newsMoment } from './glimpse.ts'
import {
  checkedSource,
  recipientAvoid,
  sourceFor,
  type StackSource
} from './stack-layout.ts'
import type { ExchangeQuote } from './exchange.ts'

export function restoreStackGeneration(
  t: E.Table,
  generation: unknown,
  version: number
) {
  if (
    typeof generation === 'number' &&
    Number.isSafeInteger(generation) &&
    generation >= 0
  )
    return generation
  for (const p of t.players) delete p.columns
  if (t.hand?.did) {
    delete t.hand.did.source
    if (t.hand.did.closing) {
      delete t.hand.did.closing.exchange.source
      delete t.hand.did.closing.paymentSource
    }
  }
  return version
}

export function storedStackLayout(t: E.Table) {
  return {
    ...t,
    players: t.players.map(p => ({ ...p, columns: E.columnsOf(t, p.id) }))
  }
}

export function currentStackSource(
  source: unknown,
  generation: number
): boolean {
  return (
    source === undefined ||
    (!!source &&
      typeof source === 'object' &&
      'generation' in source &&
      source.generation === generation)
  )
}

const isChips = (x: unknown): x is E.Chips =>
  Array.isArray(x) &&
  x.length === 3 &&
  x.every(n => Number.isInteger(n) && n >= 0)

export function heldStack(
  t: E.Table,
  id: string,
  x: unknown,
  source: unknown,
  generation: number
) {
  if (!isChips(x) || !currentStackSource(source, generation)) return null
  const has = E.player(t, id).has
  if (!x.every((count, i) => count <= has[i])) return null
  const layout = E.columnsOf(t, id)
  const take =
    source === undefined ? undefined : checkedSource(layout, x, source)
  if (take === null) return null
  return {
    held: {
      id,
      x,
      no: t.hand?.no ?? 0,
      n: t.hand?.n ?? 0,
      generation,
      ...(take ? { source: take, from: sourceFor(layout, take).from } : {})
    }
  }
}

export type StackTransfer =
  | ({ t: 'exchange' } & ExchangeQuote)
  | {
      t: 'swap'
      k: number
      with?: string
      fromWon?: number
      source?: StackSource
    }
  | {
      t: 'lend'
      to: string
      c: E.Chips
      fromWon?: number
      source?: StackSource
    }

/** Generation validation belongs at the room boundary, before the engine changes the places. */
export function transferAtGeneration(
  t: E.Table,
  id: string,
  m: StackTransfer,
  generation: number
) {
  if (!currentStackSource(m.source, generation)) throw new E.Nope('late')
  if (m.t === 'exchange') {
    const recipient = t.players.find(p => p.id === m.with)
    const hand = t.hand
    const avoid = recipient
      ? recipientAvoid(
          E.columnsOf(t, recipient.id),
          m.recipientHold,
          generation,
          hand?.no ?? 0,
          hand?.n ?? 0,
          t.v,
          newsMoment(t)
        )
      : undefined
    return E.exchange(t, id, m, avoid)
  }
  if (m.fromWon !== undefined && m.fromWon !== t.hand?.no)
    throw new E.Nope('late')
  const fromWon = m.fromWon !== undefined
  if (m.t === 'swap') return void E.swap(t, id, m.k, m.with, fromWon, m.source)
  return E.lend(t, id, m.to, m.c, fromWon, m.source)
}

export function stackGlance(
  t: E.Table,
  me: string,
  message: Message,
  generation: number
) {
  const hand = t.hand
  if (!me || (message.v === undefined && !hand)) return null
  const no = hand?.no ?? 0
  const n = hand?.n ?? 0
  if (
    message.v !== undefined &&
    (message.v !== t.v || message.no !== no || message.n !== n)
  )
    return null
  const when = { no, n, ...(message.v === undefined ? {} : { v: t.v }) }
  if (message.t === 'hold') {
    // A late source-bearing hint must not become fresh just because its stack
    // happens to contain the same count again.
    const atNews: unknown = message.atNews
    if (
      (message.source !== undefined || atNews !== undefined) &&
      !atCurrentNews(t, atNews)
    )
      return null
    const seen = heldStack(t, me, message.x, message.source, generation)
    return seen
      ? {
          held: {
            ...seen.held,
            ...when,
            ...(atNews === undefined ? {} : { atNews: newsMoment(t) })
          }
        }
      : null
  }
  const inHand = E.playing(t) && hand?.seats.some(s => s.id === me && !s.folded)
  const places: unknown = message.i
  return inHand &&
    Array.isArray(places) &&
    places.length < 5 &&
    places.every(n => Number.isInteger(n) && n >= 0 && n < 4)
    ? { look: { id: me, i: places as number[], ...when } }
    : null
}
