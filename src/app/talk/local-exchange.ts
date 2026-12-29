// Practice and the parts tables use the same exchange receipt rules as a room.
import { exchange, type Table } from '../../engine.ts'
import { exchangeIntent, rememberExchange } from '../../exchange-receipt.ts'
import type { QuotedExchange } from '../../wire.ts'

export function localExchange(
  table: Table,
  me: string,
  quote: QuotedExchange,
  i: string = crypto.randomUUID()
) {
  const receipt = exchangeIntent(table, me, { ...quote, i })
  if (!receipt) return
  exchange(table, me, quote)
  rememberExchange(table, receipt)
}
