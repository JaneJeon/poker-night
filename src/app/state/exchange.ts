import type { QuotedExchange } from '../../wire.ts'
import type { Step } from '../pace/step.ts'
import type { Said } from '../things/said.ts'
import { chipsIn } from '../things/thing.ts'
import { homeward } from '../things/home.ts'
import { happen } from '../things/settle.ts'
import { heldAt } from './grip.ts'
import type { PendingExchange, TableState } from './state.ts'

export function matchingExchange(pending: PendingExchange, said: Said) {
  if (pending.uncertain) return false
  const { news } = said
  const { quote } = pending
  return (
    news?.k === 'swap' &&
    news.n > pending.news &&
    said.me === quote.from &&
    said.exchangeSeq === quote.seq + 1 &&
    news.who === quote.from &&
    news.to === quote.with &&
    news.c?.join() === quote.c.join() &&
    news.back?.join() === quote.back.join() &&
    (said.hand?.no ?? null) === quote.no
  )
}
export function exchangeStep(pending: PendingExchange, step: Step) {
  return (
    (step.act === 'exchange' || step.act === 'look') &&
    matchingExchange(pending, step.table)
  )
}
export function releasedExchange(
  state: TableState,
  quote: QuotedExchange,
  news: number
): PendingExchange {
  return {
    quote,
    news,
    at: state.hand ? heldAt(state.hand) : null,
    ids: new Set(chipsIn(state.things, 'fingers').map(c => c.id)),
    sent: false,
    answered: false,
    uncertain: false
  }
}
/** A stale answer can follow an accepted trade. Reconcile to the current view without playing a return. */
export function resynced(state: TableState, said: Said, observed?: Said) {
  const owner = state.pendingExchange?.quote.from ?? state.table?.me
  // The sequence and mixes establish a real transfer even when a late reply cannot identify whose request counted.
  const transferred =
    observed && state.pendingExchange
      ? happen(
          state.things,
          observed,
          'exchange',
          state.pendingExchange.ids
        ).at(-1)!.things
      : state.things
  const held = chipsIn(transferred, 'fingers')
  if (owner !== said.me) held.push(...chipsIn(transferred, 'cloth'))
  const things = owner ? homeward(transferred, held, owner) : transferred
  return happen(things, said, 'look').at(-1)!.things
}

export function resyncedState(
  state: TableState,
  said: Said,
  observed?: Said,
  pendingExchange: PendingExchange | null = null
): Partial<TableState> {
  return {
    table: said,
    snap: true,
    trips: new Map(),
    things: resynced(state, said, observed),
    quiet: false,
    soundAct: null,
    pendingExchange,
    hand: null,
    target: null,
    pointed: null,
    peek: 0,
    said: false,
    why:
      pendingExchange || state.pendingExchange?.answered
        ? null
        : { why: 'table changed' }
  }
}

export function releasedState(
  state: TableState,
  quote: QuotedExchange,
  news: number
): Partial<TableState> {
  return {
    pendingExchange: releasedExchange(state, quote, news),
    hand: null,
    target: null,
    pointed: null,
    said: true
  }
}

/** Recovery keeps a sent receipt, while the pictures come from the current view. */
export function recoveredPending(state: TableState, said: Said) {
  const pending = state.pendingExchange
  return pending?.sent && !pending.answered && pending.quote.from === said.me
    ? { ...pending, uncertain: true, at: null, ids: new Set<string>() }
    : null
}
