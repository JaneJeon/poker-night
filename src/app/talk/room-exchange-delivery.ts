import type { QuotedExchange } from '../../wire.ts'
import type { Said } from '../things/said.ts'
import { exchangeActor } from '../things/offers.ts'
import { stackEpoch } from '../things/stack-places.ts'

export interface Delivery {
  quote: QuotedExchange
  id: string
  deliveries: number
  attempts: number
  uncertain: boolean
  receiptOnly: boolean
  inFlight: boolean
  waiting: boolean
  viewAfterSend: boolean
}

export function eligibility(delivery: Delivery, view: Said) {
  const { quote } = delivery
  const actor = exchangeActor(view)
  if (!actor) return 'unknown'
  if (actor.from !== quote.from) return 'obsolete'
  // The receipt check happens before any source or hand validation.
  if (delivery.deliveries && actor.seq === quote.seq + 1) return 'eligible'
  // After a writer without a sequence has appeared, capability returning
  // cannot authorize the old offer again. Only query its possible receipt.
  if (delivery.receiptOnly) return 'obsolete'
  if (actor.seq !== quote.seq || (view.hand?.no ?? null) !== quote.no)
    return 'obsolete'
  if (quote.source && stackEpoch(view) === null) return 'unknown'
  if (quote.source && quote.source.generation !== stackEpoch(view))
    return 'obsolete'
  return 'eligible'
}
