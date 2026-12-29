// The generation belongs to the room serialization, not to the game rules or individual chip IDs.
import * as E from './engine.ts'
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
  if (t.hand?.did) delete t.hand.did.source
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
  if (
    !t.hand ||
    !E.options(t, id)?.max ||
    !isChips(x) ||
    !currentStackSource(source, generation)
  )
    return null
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
      no: t.hand.no,
      n: t.hand.n,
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
    const avoid =
      recipient && hand && E.options(t, recipient.id)?.max
        ? recipientAvoid(
            E.columnsOf(t, recipient.id),
            m.recipientHold,
            generation,
            hand.no,
            hand.n,
            t.v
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
