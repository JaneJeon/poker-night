// What the player can see and start at the local practice table.
import * as E from '../../engine.ts'
import type { Said } from '../things/said.ts'

export function nextPracticeDeal(table: E.Table, you: string) {
  const who = table.players.filter(p => p.chips > 0).map(p => p.id)
  const by = table.dealer ?? you
  const enough = who.length > 1
  return { who, by, enough, ready: enough && E.canDeal(table, by, who) }
}

export function practiceView(
  table: E.Table,
  stackGeneration: number,
  you: string
): Said {
  const next = E.playing(table) ? null : nextPracticeDeal(table, you)
  const deals = next ? next.ready : !!table.hand!.due && table.dealer === you
  return structuredClone({
    ...E.view(table, you, () => true),
    stackGeneration,
    dealer: table.dealer ?? you,
    me: you,
    exchangeSeq: table.exchanges?.[you]?.seq ?? 0,
    deal: deals,
    ...(next?.enough && !next.ready
      ? { dealBlocked: 'change' as const, dealBlockedFor: you }
      : {}),
    skipIn: {}
  })
}
