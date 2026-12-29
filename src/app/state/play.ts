// The state of one table, and the only ways it changes: the table says something, or your own hand does something. What the table says is
// played one step after the other: the next begins when everything has landed and everyone could take it in.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { lands, trips, type Trip } from '../pace/trips.ts'
import type { Said } from '../things/said.ts'
import { happen, movedBetween, settle, type Settled } from '../things/settle.ts'
import type { Things } from '../things/thing.ts'
import { EMPTY, type TableState } from './state.ts'

export interface PlayedTable {
  store: StoreApi<TableState>
  /** The table says how it is now. While nobody looks at the page, nothing is played back. */
  hear: (said: Said, looking?: boolean) => void
  /** What you said doesn't count, so everything goes back to where the table says it lies. */
  refuse: () => void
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

  function next() {
    const step = waiting.shift()
    playing = !!step
    if (step) begin(step, happen(store.getState().things, step.table, step.act))
  }
  function begin(step: Step, [now, ...later]: Settled[]) {
    const rest = send(now.things, trips(now.moved, now.act), {
      table: step.table,
      quiet: step.quiet || later.length > 0
    })
    if (later.length) after(rest, () => begin(step, later))
    else if (rest || step.read || waiting.length) after(rest + step.read, next)
    else playing = false
  }

  return {
    store,
    stop,
    hear(said, looking = true) {
      if (!looking) stop()
      waiting.push(...steps(looking ? newest : null, said))
      newest = said
      store.setState({ said: false })
      if (!playing) next()
    },
    refuse() {
      const { things, table } = store.getState()
      if (!table) return
      const back = settle(things, table, 'refused')
      send(back.things, trips(back.moved, 'refused'), { said: false })
    },
    move(things, ms, more = {}, released = []) {
      const next = new Map(things.map(t => [t.id, t]))
      const moved = movedBetween(store.getState().things, next).map(m => m.id)
      const trip: Trip = { delay: 0, ms }
      const going = new Map([...moved, ...released].map(id => [id, trip]))
      send(things, going, more)
    }
  }
}
