// The identity of a quoted exchange survives reconnection and the legacy request acknowledgement.
import { Nope, type Table } from './engine.ts'

interface ExchangeIdentity {
  from: string
  seq: number
  i: string
}

export function exchangeAccepted(
  table: Table,
  player: string | undefined,
  message: Record<string, unknown>
) {
  const last = player && table.exchanges?.[player]
  return (
    !!last &&
    player === message.from &&
    message.seq === last.seq - 1 &&
    message.i === last.id
  )
}

/** A new exchange belongs to the current owner and sequence. Null means it already counted; undefined means a different act. */
export function exchangeIntent(
  table: Table,
  player: string | undefined,
  message: Record<string, unknown>
): ExchangeIdentity | null | undefined {
  if (message.t !== 'exchange') return undefined
  const { from, seq, i } = message
  if (
    typeof i !== 'string' ||
    !i.length ||
    i.length > 40 ||
    typeof from !== 'string' ||
    !from ||
    typeof seq !== 'number' ||
    !Number.isSafeInteger(seq) ||
    seq < 0
  )
    throw new Nope('bad')
  if (!player || player !== from) throw new Nope('late')
  if (exchangeAccepted(table, player, message)) return null
  const last = table.exchanges?.[player]
  const current = last?.seq ?? 0
  if (seq !== current || seq === Number.MAX_SAFE_INTEGER || last?.id === i)
    throw new Nope('late')
  return { from, seq, i }
}

export function rememberExchange(table: Table, quote: ExchangeIdentity) {
  table.exchanges ??= {}
  table.exchanges[quote.from] = { seq: quote.seq + 1, id: quote.i }
}

export function trimExchangeReceipts(
  table: Table,
  hasPlace: (id: string) => boolean
) {
  if (table.exchanges) {
    for (const player of Object.keys(table.exchanges))
      if (!hasPlace(player)) delete table.exchanges[player]
  }
}
