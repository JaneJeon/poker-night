import type { Chips } from '../../engine.ts'
import {
  chooseExchangeStacks,
  recipientAvoid,
  sourceFor,
  type RecipientHold,
  type StackTake
} from '../../stack-layout.ts'
import {
  atCurrentNews,
  holdingKey,
  isCurrent,
  newsMoment
} from '../../glimpse.ts'
import type { Glimpse, QuotedExchange } from '../../wire.ts'
import { personOf, type Said } from './said.ts'
import { columnsFor, liftedFrom, stackEpoch } from './stack-places.ts'

/** Only the currently visible, validated gesture may prefer the recipient's other columns. */
export function visibleRecipientHold(
  table: Said,
  who: string,
  glimpses?: ReadonlyMap<string, Glimpse>,
  latestNews?: number | null
): RecipientHold | undefined {
  const g = glimpses?.get(holdingKey(who))
  const layout = columnsFor(table, who)
  if (
    !g ||
    !('held' in g) ||
    !layout ||
    !personOf(table, who)?.on ||
    !isCurrent(table, g) ||
    !atCurrentNews(table, g.atNews) ||
    (latestNews != null && g.atNews !== latestNews)
  )
    return
  const take = liftedFrom(table, who, g)
  if (!take || !Object.keys(take).length) return
  return {
    ...sourceFor(layout, take, stackEpoch(table)!),
    no: g.no,
    n: g.n,
    atNews: g.atNews!,
    ...(g.v === undefined ? {} : { v: g.v })
  }
}

export function quoteWithRecipient(
  state: {
    table: Said | null
    glimpses: ReadonlyMap<string, Glimpse>
    latestNews?: number | null
  },
  quote: QuotedExchange
): QuotedExchange {
  const { recipientHold: _old, ...money } = quote
  const hint =
    state.table &&
    visibleRecipientHold(
      state.table,
      quote.with,
      state.glimpses,
      state.latestNews
    )
  return hint ? { ...money, recipientHold: hint } : money
}

export function exchangeReturnSlots(
  table: Said,
  who: string,
  chips: Chips,
  glimpses?: ReadonlyMap<string, Glimpse>,
  latestNews?: number | null
): StackTake | null {
  const layout = columnsFor(table, who)
  if (!layout) return null
  const hint = visibleRecipientHold(table, who, glimpses, latestNews)
  const avoid = recipientAvoid(
    layout,
    hint,
    stackEpoch(table)!,
    table.hand?.no ?? 0,
    table.hand?.n ?? 0,
    table.v,
    newsMoment(table)
  )
  return chooseExchangeStacks(layout, chips, avoid)
}
