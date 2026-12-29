import type { StoreApi } from 'zustand/vanilla'
import type { QuotedExchange } from '../../wire.ts'
import type { PlayedTable } from './play.ts'
import type { Said } from '../things/said.ts'
import { exchangeActor } from '../things/offers.ts'
import { letGo } from '../things/hand.ts'
import type { TableState } from './state.ts'
import { releasedExchange, releasedState } from './exchange.ts'

export function exchangesFor(
  store: StoreApi<TableState>,
  {
    newest,
    resync,
    move,
    resume
  }: {
    newest: () => Said | null
    resync: (said: Said, uncertain?: boolean) => void
    move: PlayedTable['move']
    resume: () => void
  }
) {
  function releaseExchange(quote: QuotedExchange) {
    const state = store.getState()
    if (
      !state.table ||
      !state.exchangeReady ||
      (state.pendingExchange && !state.pendingExchange.uncertain)
    )
      return
    const unconfirmed = new Set(state.unconfirmedExchanges)
    if (state.pendingExchange?.uncertain)
      unconfirmed.add(state.pendingExchange.quote)
    store.setState({
      ...releasedState(state, quote, newest()?.news?.n ?? 0),
      unconfirmedExchanges: unconfirmed
    })
  }
  return {
    releaseExchange,
    interruptExchange() {
      const state = store.getState()
      if (!state.exchangeReady) return
      store.setState({
        exchangeReady: false,
        exchangePress: state.exchangePress + 1
      })
      const pending = state.pendingExchange
      if (!state.table || (pending?.sent && !pending.uncertain)) return
      if (state.target?.offer.does !== 'exchange' && (!pending || pending.sent))
        return
      move(
        letGo(state.things, state.table.me!),
        260,
        {
          hand: null,
          target: null,
          pointed: null,
          pendingExchange: pending?.sent ? pending : null,
          said: false,
          why: { why: 'table changed' }
        },
        [],
        true
      )
    },
    uncertainExchange(quote: QuotedExchange) {
      const state = store.getState()
      if (state.table?.me !== quote.from) return
      const pending = state.pendingExchange
      if (
        pending &&
        (pending.quote !== quote || pending.answered || pending.uncertain)
      )
        return
      const current = newest()
      if (pending && current) resync(current, true)
      else if (!pending)
        store.setState({
          pendingExchange: {
            ...releasedExchange(state, quote, current?.news?.n ?? 0),
            sent: true,
            uncertain: true,
            at: null,
            ids: new Set()
          }
        })
    },
    unconfirmedExchange(quote: QuotedExchange) {
      const state = store.getState()
      if (state.table?.me !== quote.from) return
      if (state.pendingExchange?.quote === quote) {
        if (state.pendingExchange.answered) return
        const current = newest()
        if (!state.pendingExchange.uncertain && current) resync(current, true)
        store.setState({ pendingExchange: null })
      }
      store.setState({
        unconfirmedExchanges: new Set([
          ...store.getState().unconfirmedExchanges,
          quote
        ])
      })
    },
    sendExchange(quote: QuotedExchange) {
      const state = store.getState()
      const current = newest()
      const actor = current && exchangeActor(current)
      if (
        !state.exchangeReady ||
        !actor ||
        actor.from !== quote.from ||
        actor.seq !== quote.seq ||
        (state.pendingExchange?.sent && !state.pendingExchange.uncertain)
      ) {
        if (state.pendingExchange && !state.pendingExchange.sent && current)
          resync(current)
        return false
      }
      releaseExchange(quote)
      const pending = store.getState().pendingExchange
      if (!pending || pending.quote !== quote) return false
      store.setState({ pendingExchange: { ...pending, sent: true } })
      return true
    },
    confirmExchange(quote?: QuotedExchange) {
      const { pendingExchange, unconfirmedExchanges } = store.getState()
      if (quote && unconfirmedExchanges.has(quote)) {
        const remaining = new Set(unconfirmedExchanges)
        remaining.delete(quote)
        store.setState({ unconfirmedExchanges: remaining })
      }
      if (!pendingExchange || (quote && pendingExchange.quote !== quote)) return
      if (pendingExchange.uncertain) {
        store.setState({ pendingExchange: null })
        return
      }
      store.setState({
        pendingExchange: { ...pendingExchange, answered: true }
      })
      resume()
    },
    refuseExchange(why: string, request?: QuotedExchange) {
      const { things, table, pendingExchange, unconfirmedExchanges } =
        store.getState()
      if (request && unconfirmedExchanges.has(request)) {
        const remaining = new Set(unconfirmedExchanges)
        remaining.delete(request)
        store.setState({ unconfirmedExchanges: remaining })
      }
      if (
        !table ||
        !pendingExchange ||
        (request && pendingExchange.quote !== request) ||
        pendingExchange.answered
      )
        return
      // A first delivery can be refused after its view forced a direct redraw.
      // The transport only reports a definitive refusal here, never a lost reply.
      if (pendingExchange.uncertain) {
        store.setState({ pendingExchange: null, why: { why: 'table changed' } })
        return
      }
      const current = newest()
      if (why !== 'none' && current) return resync(current)
      move(
        letGo(things, table.me!),
        260,
        {
          pendingExchange: null,
          said: false,
          why: { why: 'nobody can change it' }
        },
        [],
        true
      )
      resume()
    }
  }
}
