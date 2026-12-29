import type { Socket } from 'socket.io-client'
import type {
  QuotedExchange,
  Refusal,
  ToBrowser,
  ToServer
} from '../../wire.ts'
import type { Said } from '../things/said.ts'
import { exchangeActor } from '../things/offers.ts'
import { stackEpoch } from '../things/stack-places.ts'
import type { Hears } from './talk.ts'

interface Delivery {
  quote: QuotedExchange
  id: string
  deliveries: number
  attempts: number
  uncertain: boolean
  inFlight: boolean
  waiting: boolean
  viewAfterSend: boolean
}

function eligibility(delivery: Delivery, view: Said) {
  const { quote } = delivery
  const actor = exchangeActor(view)
  if (!actor) return 'unknown'
  if (actor.from !== quote.from) return 'obsolete'
  // The receipt check happens before any source or hand validation.
  if (delivery.deliveries && actor.seq === quote.seq + 1) return 'eligible'
  if (actor.seq !== quote.seq || (view.hand?.no ?? null) !== quote.no)
    return 'obsolete'
  if (quote.source && stackEpoch(view) === null) return 'unknown'
  if (quote.source && quote.source.generation !== stackEpoch(view))
    return 'obsolete'
  return 'eligible'
}

const ATTEMPTS = 6
const ANSWER_TIMEOUT = 5000

/** Keep the exact receipt outside Socket.IO's reconnect queue, which drains before the current view arrives. */
export function roomExchanges(
  socket: Socket<ToBrowser<Said>, ToServer>,
  view: () => Said | null,
  listener: () => Hears | null
) {
  let stale: { why: string; say: QuotedExchange } | null = null
  const exchanges = new Map<string, Delivery>()
  const unconfirmed = new Map<string, Delivery>()

  const showStale = () => {
    const atTable = listener()
    if (!stale || !atTable || !view()) return
    const { why, say } = stale
    stale = null
    atTable.refused(why, say)
  }
  const capable = () => {
    const current = view()
    return socket.connected && current ? exchangeActor(current) : null
  }
  function reportUnknown(delivery: Delivery) {
    if (view()?.me === delivery.quote.from)
      listener()?.uncertainExchange?.(delivery.quote)
  }
  function retire(delivery: Delivery) {
    if (exchanges.get(delivery.quote.from) !== delivery) return
    exchanges.delete(delivery.quote.from)
    if (!delivery.deliveries) {
      listener()?.refused('bad', delivery.quote)
      return
    }
    unconfirmed.set(delivery.id, delivery)
    if (view()?.me === delivery.quote.from)
      listener()?.unconfirmedExchange?.(delivery.quote)
  }
  function attempt(delivery: Delivery, hears: Hears) {
    const engine = socket.io.engine
    if (!engine.transport.writable) {
      if (!delivery.waiting) {
        delivery.waiting = true
        engine.once('drain', () => {
          delivery.waiting = false
          if (exchanges.get(delivery.quote.from) === delivery) reconcile()
        })
      }
      return
    }
    delivery.waiting = false
    delivery.inFlight = true
    delivery.attempts++
    const answer = (lost: Error | null, refused: Refusal) => {
      delivery.inFlight = false
      const active = exchanges.get(delivery.quote.from) === delivery
      if (!lost && refused === null) {
        if (active) exchanges.delete(delivery.quote.from)
        unconfirmed.delete(delivery.id)
        hears.accepted?.(delivery.quote)
        if (listener() !== hears && view()?.me === delivery.quote.from)
          listener()?.accepted?.(delivery.quote)
        return
      }
      if (!active) {
        if (
          !lost &&
          typeof refused === 'string' &&
          !delivery.uncertain &&
          delivery.deliveries === 1
        ) {
          unconfirmed.delete(delivery.id)
          hears.refused(refused, delivery.quote)
          if (listener() !== hears && view()?.me === delivery.quote.from)
            listener()?.refused(refused, delivery.quote)
        }
        return
      }
      if (lost || typeof refused !== 'string') {
        if (delivery.deliveries) delivery.uncertain = true
        if (
          !delivery.deliveries &&
          (!capable() || delivery.attempts >= ATTEMPTS)
        ) {
          retire(delivery)
          return
        }
        if (delivery.uncertain) reportUnknown(delivery)
        reconcile()
        return
      }
      if (delivery.uncertain) {
        reportUnknown(delivery)
        if (
          capable() &&
          view()?.me === delivery.quote.from &&
          delivery.viewAfterSend
        )
          retire(delivery)
        return
      }
      exchanges.delete(delivery.quote.from)
      if (listener() !== hears || !view()) {
        stale = { why: refused, say: delivery.quote }
        showStale()
      } else hears.refused(refused, delivery.quote)
    }
    // Volatile bypasses Socket.IO's automatic queue. The request ID stays fixed across our own acknowledged retries.
    socket.volatile
      .timeout(ANSWER_TIMEOUT)
      .emit('say', { ...delivery.quote, i: delivery.id }, answer)
  }
  function showHistorical() {
    const owner = view()?.me
    for (const past of unconfirmed.values())
      if (past.quote.from === owner)
        listener()?.unconfirmedExchange?.(past.quote)
  }
  function reconcile() {
    const hears = listener()
    const current = view()
    if (!hears || !current) return
    for (const delivery of exchanges.values()) {
      if (delivery.uncertain) reportUnknown(delivery)
      if (!capable()) continue
      const canRepeat = eligibility(delivery, current)
      if (canRepeat === 'obsolete') {
        retire(delivery)
        continue
      }
      if (
        canRepeat === 'eligible' &&
        !delivery.inFlight &&
        delivery.attempts < ATTEMPTS
      )
        attempt(delivery, hears)
    }
  }
  // Count actual packets, not a discarded volatile emission.
  socket.onAnyOutgoing(
    (event: string, message?: Parameters<ToServer['say']>[0]) => {
      if (event !== 'say' || message?.t !== 'exchange') return
      const delivery = exchanges.get(message.from)
      if (!delivery || delivery.id !== message.i) return
      if (++delivery.deliveries > 1) delivery.uncertain = true
      delivery.viewAfterSend = false
    }
  )
  return {
    disconnected() {
      // A ping expiry can put even a volatile packet in Socket.IO's send buffer.
      // Do not let it drain ahead of the new writer's view.
      socket.sendBuffer = socket.sendBuffer.filter(packet => {
        const data = packet.data as [string, { t?: string }] | undefined
        return data?.[0] !== 'say' || data[1]?.t !== 'exchange'
      })
      for (const delivery of exchanges.values()) {
        delivery.attempts = 0
        delivery.waiting = false
        if (delivery.deliveries) delivery.uncertain = true
        else if (!delivery.inFlight) retire(delivery)
      }
    },
    heard(previous: Said | null, now: Said) {
      const actor = exchangeActor(now)
      if (!actor) {
        for (const delivery of exchanges.values()) {
          if (delivery.deliveries) delivery.uncertain = true
          else if (!delivery.inFlight) retire(delivery)
        }
      } else if (!previous || !exchangeActor(previous)) {
        for (const delivery of exchanges.values()) delivery.attempts = 0
      }
      const delivery = now.me ? exchanges.get(now.me) : undefined
      if (delivery?.inFlight) delivery.viewAfterSend = true
      if (previous?.me !== now.me) showHistorical()
      showStale()
      reconcile()
    },
    attached() {
      for (const delivery of exchanges.values())
        if (delivery.deliveries) delivery.uncertain = true
      showHistorical()
      showStale()
      reconcile()
    },
    say(quote: QuotedExchange, hears: Hears) {
      const actor = capable()
      if (!actor) return hears.refused('bad', quote)
      if (actor.from !== quote.from || actor.seq !== quote.seq)
        return hears.refused('late', quote)
      const previous = exchanges.get(quote.from)
      if (previous) {
        if (previous.quote === quote) return
        retire(previous)
      }
      const delivery: Delivery = {
        quote,
        id: crypto.randomUUID(),
        deliveries: 0,
        attempts: 0,
        uncertain: false,
        inFlight: false,
        waiting: false,
        viewAfterSend: false
      }
      exchanges.set(quote.from, delivery)
      attempt(delivery, hears)
    }
  }
}
