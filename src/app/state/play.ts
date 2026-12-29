// The state of one table, and the only ways it changes: the table says something, or your own hand does something. What the table says is
// played one step after the other: the next begins when everything has landed and everyone could take it in.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { lands, trips, type Trip } from '../pace/trips.ts'
import type { ExchangeQuote } from '../../exchange.ts'
import { heldAt } from './grip.ts'
import { letGo } from '../things/hand.ts'
import { chipsIn } from '../things/thing.ts'
import type { Said } from '../things/said.ts'
import { happen, movedBetween, settle, type Settled } from '../things/settle.ts'
import type { Things } from '../things/thing.ts'
import { EMPTY, type PendingExchange, type TableState } from './state.ts'

export interface PlayedTable {
  store: StoreApi<TableState>
  /** The table says how it is now. While nobody looks at the page, nothing is played back. */
  hear: (said: Said, looking?: boolean) => void
  /** What you said doesn't count, so everything goes back to where the table says it lies. */
  refuse: (exchange?: boolean) => void
  releaseExchange: (quote: ExchangeQuote) => void
  sendExchange: (quote: ExchangeQuote) => boolean
  confirmExchange: () => void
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

  function matches(pending: PendingExchange, said: Said) {
    const { news } = said
    const { quote } = pending
    return (
      news?.k === 'swap' &&
      news.n > pending.news &&
      news.who === said.me &&
      news.to === quote.with &&
      news.c?.join() === quote.c.join() &&
      news.back?.join() === quote.back.join() &&
      (said.hand?.no ?? null) === quote.no
    )
  }
  function exchangeStep(pending: PendingExchange, step: Step) {
    return (
      (step.act === 'exchange' || step.act === 'look') &&
      matches(pending, step.table)
    )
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
          matching ? pendingExchange.ids : undefined
        ),
        matching,
        instant
      )
    } else if (pendingExchange?.answered && table) {
      // A reconnect can skip the exact news. The latest view owns the counts.
      move(letGo(things, table.me!), 260, {
        pendingExchange: null,
        said: false
      })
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
        quiet: step.quiet || later.length > 0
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
      const { pendingExchange } = store.getState()
      if (!looking) {
        // Keep the matching accepted view through a catch-up even if its animation has not started yet.
        const accepted =
          pendingExchange && waiting.find(s => exchangeStep(pendingExchange, s))
        stop()
        if (accepted && !matches(pendingExchange, said))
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
    confirmExchange() {
      const { pendingExchange } = store.getState()
      if (!pendingExchange) return
      store.setState({
        pendingExchange: { ...pendingExchange, answered: true }
      })
      if (!playing) next()
    },
    refuse(exchange = false) {
      const { things, table, pendingExchange } = store.getState()
      if (!table) return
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

  function releaseExchange(quote: ExchangeQuote) {
    const { things, hand, table, pendingExchange } = store.getState()
    if (!table || pendingExchange) return
    store.setState({
      pendingExchange: {
        quote,
        news: newest?.news?.n ?? 0,
        at: hand ? heldAt(hand) : null,
        ids: new Set(chipsIn(things, 'fingers').map(c => c.id)),
        sent: false,
        answered: false
      },
      hand: null,
      target: null,
      pointed: null,
      said: true
    })
  }
  function move(
    things: Things,
    ms: number,
    more: Partial<TableState> = {},
    released: string[] = []
  ) {
    const next = new Map(things.map(t => [t.id, t]))
    const moved = movedBetween(store.getState().things, next).map(m => m.id)
    const trip: Trip = { delay: 0, ms }
    const going = new Map([...moved, ...released].map(id => [id, trip]))
    send(things, going, more)
  }
}
