// The table and your hand both move things. Each table step begins after the previous one has landed.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { trips } from '../pace/trips.ts'
import type { QuotedExchange } from '../../wire.ts'
import {
  exchangeStep,
  matchingExchange,
  releasedState,
  resyncedState
} from './exchange.ts'
import { letGo } from '../things/hand.ts'
import type { Said } from '../things/said.ts'
import { happen, settle, type Settled } from '../things/settle.ts'
import { homePositions } from '../things/stack-places.ts'
import { recoveredTable, stackRecovery } from './stack-recovery.ts'
import type { Things } from '../things/thing.ts'
import { EMPTY, type TableState } from './state.ts'
import { contactsFor } from './contacts.ts'

export interface PlayedTable {
  store: StoreApi<TableState>
  /** The table says how it is now. While nobody looks at the page, nothing is played back. */
  hear: (said: Said, looking?: boolean) => void
  /** What you said doesn't count, so everything goes back to where the table says it lies. */
  refuse: (exchange?: boolean, why?: string, request?: QuotedExchange) => void
  releaseExchange: (quote: QuotedExchange) => void
  sendExchange: (quote: QuotedExchange) => boolean
  confirmExchange: (quote?: QuotedExchange) => void
  /** Your hand moved things. They take so many milliseconds to get there, and so do those it lets go of without having moved them. */
  move: (
    things: Things,
    ms: number,
    more?: Partial<TableState>,
    released?: string[],
    silent?: boolean
  ) => void
  /** Forgets everything that was still to come. */
  stop: () => void
  /** Forget the sounds of steps already in progress or waiting to be shown. */
  muteQueued: () => void
}

export function createTable(): PlayedTable {
  const store = createStore<TableState>(() => EMPTY)
  const waiting: Step[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let newest: Said | null = null
  let playing = false
  let unknownAfterRollback = false
  const contacts = contactsFor(store, after)

  function after(ms: number, then: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      then()
    }, ms)
    timers.add(timer)
  }
  function stop() {
    timers.forEach(clearTimeout)
    timers.clear()
    waiting.length = 0
    playing = false
    contacts.start(null)
    store.setState(s => ({ trips: new Map(), soundEpoch: s.soundEpoch + 1 }))
  }

  function next() {
    const step = waiting[0]
    const { things, table, pendingExchange } = store.getState()
    const matching = !!(
      step &&
      pendingExchange &&
      exchangeStep(pendingExchange, step)
    )
    // The view can reach us before the request's own answer. Keep the matching transfer queued until that answer.
    if (matching && !pendingExchange.answered) {
      playing = false
      return
    }
    waiting.shift()
    const instant = step?.act === 'look'
    const play =
      matching && instant ? { ...step, act: 'exchange' as const } : step
    contacts.start(play ?? null, matching ? pendingExchange.quote : undefined)
    playing = !!play
    if (play) {
      begin(
        play,
        happen(
          things,
          play.table,
          play.act,
          matching ? pendingExchange.ids : undefined,
          table
        ),
        matching,
        instant
      )
    } else if (
      pendingExchange?.answered &&
      table &&
      newest?.exchangeSeq !== pendingExchange.quote.seq
    ) {
      // A newer view can skip the exact accepted news. Until its sequence changes, the answer alone proves no destination.
      resync(newest ?? table)
    }
  }
  function begin(
    step: Step,
    [now, ...later]: Settled[],
    accepted = false,
    instant = false
  ) {
    const snap = instant || now.act === 'look'
    const { going, soundState } = contacts.forStep(step, now, snap)
    const rest = contacts.send(now.things, going, {
      ...(accepted && now.act === step.act
        ? { pendingExchange: null, said: false }
        : {}),
      ...soundState,
      table: step.table,
      quiet: step.quiet || later.length > 0 || waiting[0]?.act === 'deck',
      snap,
      ...(now.act === 'home' && now.moved.some(m => m.from === 'fingers')
        ? { hand: null, target: null, pointed: null }
        : {})
    })
    if (later.length) after(rest, () => begin(step, later, accepted, instant))
    else if (rest || step.read || waiting.length) after(rest + step.read, next)
    else next()
  }

  return {
    store,
    stop,
    muteQueued: () => contacts.muteQueued(waiting),
    hear(said, looking = true) {
      const recovery = stackRecovery(newest, said, unknownAfterRollback)
      unknownAfterRollback = recovery.unknownAfterRollback
      if (recovery.snap) {
        stop()
        store.setState(recoveredTable(store.getState(), said))
        newest = said
        return
      }
      const { pendingExchange } = store.getState()
      if (newest && newest.me !== said.me) return resync(said)
      // A server without the receipt sequence cannot establish this quote's transfer.
      if (pendingExchange && said.exchangeSeq === undefined) return resync(said)
      if (!looking) {
        // Keep the matching accepted view through a catch-up even if its animation has not started yet.
        const accepted =
          pendingExchange && waiting.find(s => exchangeStep(pendingExchange, s))
        stop()
        if (accepted && !matchingExchange(pendingExchange, said))
          waiting.push({
            act: 'look',
            table: accepted.table,
            quiet: false,
            read: 0
          })
      }
      waiting.push(...steps(looking ? newest : null, said))
      newest = said
      if (!pendingExchange) store.setState({ said: false })
      if (!playing) next()
    },
    releaseExchange,
    sendExchange(quote) {
      if (store.getState().pendingExchange?.sent) return false
      releaseExchange(quote)
      const pending = store.getState().pendingExchange
      if (!pending) return false
      store.setState({ pendingExchange: { ...pending, sent: true } })
      return true
    },
    confirmExchange(quote) {
      const { pendingExchange } = store.getState()
      if (!pendingExchange || (quote && pendingExchange.quote !== quote)) return
      store.setState({
        pendingExchange: { ...pendingExchange, answered: true }
      })
      if (!playing) next()
    },
    refuse(exchange = false, why = 'none', request) {
      unknownAfterRollback = false
      const { things, table, pendingExchange } = store.getState()
      if (!table) return
      if (
        exchange &&
        (!pendingExchange || (request && pendingExchange.quote !== request))
      ) {
        if (why !== 'none') store.setState({ why: { why: 'table changed' } })
        return
      }
      if (exchange && why !== 'none' && newest) return resync(newest)
      if (pendingExchange) {
        if (!exchange) return
        const back = letGo(things, table.me!)
        move(
          back,
          260,
          {
            pendingExchange: null,
            said: false,
            why: { why: 'nobody can change it' }
          },
          [],
          true
        )
        if (!playing) next()
        return
      }
      const back = settle(things, table, 'refused')
      contacts.send(back.things, trips(back, 'refused'), { said: false })
    },
    move
  }

  function resync(said: Said) {
    const state = store.getState()
    const pending = state.pendingExchange
    const observed = pending && waiting.find(s => exchangeStep(pending, s))
    stop()
    newest = said
    store.setState(resyncedState(state, said, observed?.table))
  }
  function releaseExchange(quote: QuotedExchange) {
    const state = store.getState()
    if (!state.table || state.pendingExchange) return
    store.setState(releasedState(state, quote, newest?.news?.n ?? 0))
  }
  function move(
    things: Things,
    ms: number,
    more: Partial<TableState> = {},
    released: string[] = [],
    silent = false
  ) {
    const arranged = homePositions(things, store.getState().table)
    const going = contacts.forHand(arranged, ms, more, released, silent)
    contacts.send(arranged, going, { snap: false, ...more })
  }
}
