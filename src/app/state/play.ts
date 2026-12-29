// The table and your hand both move things. Each table step begins after the previous one has landed.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { lands, trips, type Trip } from '../pace/trips.ts'
import type { QuotedExchange } from '../../wire.ts'
import {
  exchangeStep,
  matchingExchange,
  releasedState,
  resyncedState
} from './exchange.ts'
import { letGo } from '../things/hand.ts'
import type { Said } from '../things/said.ts'
import { happen, movedBetween, settle, type Settled } from '../things/settle.ts'
import { homePositions } from '../things/stack-places.ts'
import { recoveredTable, stackRecovery } from './stack-recovery.ts'
import type { Things } from '../things/thing.ts'
import { EMPTY, type TableState } from './state.ts'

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
    released?: string[]
  ) => void
  /** Forgets everything that was still to come. */
  stop: () => void
}

export function createTable(): PlayedTable {
  const store = createStore<TableState>(() => EMPTY)
  const waiting: Step[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let newest: Said | null = null
  let playing = false
  let unknownAfterRollback = false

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
    store.setState({ trips: new Map() })
  }

  /** Sets things off, and marks each as landed when it is. Says how long that takes altogether. */
  function send(
    things: Things,
    going: ReadonlyMap<string, Trip>,
    more: Partial<TableState>
  ) {
    const now = new Map([...store.getState().trips, ...going])
    store.setState({ ...more, things, trips: now })
    const times = [...new Set([...going.values()].map(lands))]
    for (const time of times)
      after(time, () => land([...going].filter(([, t]) => lands(t) === time)))
    return Math.max(0, ...times)
  }
  function land(landed: [string, Trip][]) {
    const still = new Map(store.getState().trips)
    // A thing that was picked up again on the way is on another trip by now.
    for (const [id, trip] of landed)
      if (still.get(id) === trip) still.delete(id)
    store.setState({ trips: still })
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
    playing = !!step
    if (step) {
      const instant = step.act === 'look'
      const play =
        matching && instant ? { ...step, act: 'exchange' as const } : step
      begin(
        play,
        happen(
          things,
          step.table,
          play.act,
          matching ? pendingExchange.ids : undefined,
          table
        ),
        matching,
        instant
      )
    } else if (pendingExchange?.answered && table) {
      // A reconnect can skip the exact news. The latest view owns the counts.
      resync(newest ?? table)
    }
  }
  function begin(
    step: Step,
    [now, ...later]: Settled[],
    accepted = false,
    instant = false
  ) {
    const rest = send(
      now.things,
      trips(now.moved, instant ? 'look' : now.act, step.explicitExchange),
      {
        ...(accepted && now.act === step.act
          ? { pendingExchange: null, said: false }
          : {}),
        table: step.table,
        quiet: step.quiet || later.length > 0,
        snap: instant || now.act === 'look',
        ...(now.act === 'home' && now.moved.some(m => m.from === 'fingers')
          ? { hand: null, target: null, pointed: null }
          : {})
      }
    )
    if (later.length) after(rest, () => begin(step, later, accepted, instant))
    else if (rest || step.read || waiting.length) after(rest + step.read, next)
    else next()
  }

  return {
    store,
    stop,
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
        move(back, 260, {
          pendingExchange: null,
          said: false,
          why: { why: 'nobody can change it' }
        })
        if (!playing) next()
        return
      }
      const back = settle(things, table, 'refused')
      send(back.things, trips(back.moved, 'refused'), { said: false })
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
    released: string[] = []
  ) {
    const arranged = homePositions(things, store.getState().table)
    const next = new Map(arranged.map(t => [t.id, t]))
    const moved = movedBetween(store.getState().things, next).map(m => m.id)
    const trip: Trip = { delay: 0, ms }
    const going = new Map([...moved, ...released].map(id => [id, trip]))
    send(arranged, going, { snap: false, ...more })
  }
}
