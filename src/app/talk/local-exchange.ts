// Practice and the parts tables use the same exchange receipt rules as a room.
import type { Table } from '../../engine.ts'
import { transferAtGeneration } from '../../room-stacks.ts'
import { exchangeIntent, rememberExchange } from '../../exchange-receipt.ts'
import type { QuotedExchange } from '../../wire.ts'

export function localExchange(
  table: Table,
  me: string,
  quote: QuotedExchange,
  i: string = crypto.randomUUID(),
  generation = 0
) {
  const receipt = exchangeIntent(table, me, { ...quote, i })
  if (!receipt) return
  transferAtGeneration(table, me, quote, generation)
  rememberExchange(table, receipt)
}
