// Plays what the table says, one step after the other. The next step begins when everything has landed and everyone could take it in.
import { createStore, type StoreApi } from 'zustand/vanilla'
import { steps, type Step } from '../pace/steps.ts'
import { lands, trips } from '../pace/trips.ts'
import type { Said } from '../things/said.ts'
import { happen, type Settled } from '../things/settle.ts'
import { EMPTY, type TableState } from './state.ts'

export interface PlayedTable extends StoreApi<TableState> {
  /** The table says how it is now. `seen` is false while nobody looks at the page: then nothing is played back. */
  hear: (said: Said, seen?: boolean) => void
  /** Forgets everything that was still to come. */
  stop: () => void
}

export function createTable(): PlayedTable {
  const store = createStore<TableState>(() => EMPTY)
  const waiting: Step[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let newest: Said | null = null

  const after = (ms: number, then: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer)
      then()
    }, ms)
    timers.add(timer)
  }
  const stop = () => {
    timers.forEach(clearTimeout)
    timers.clear()
    waiting.length = 0
  }

  function next() {
    const step = waiting.shift()
    if (step) begin(step, happen(store.getState().things, step.table, step.act))
  }
  function begin(step: Step, [now, ...later]: Settled[]) {
    const last = !later.length
    const onTheWay = trips(now.moved, last ? step.act : 'home')
    store.setState({
      things: now.things,
      trips: onTheWay,
      ...(last ? { table: step.table, quiet: step.quiet } : { quiet: true })
    })
    const times = [...new Set([...onTheWay.values()].map(lands))]
    for (const time of times) after(time, () => land(time))
    const rest = Math.max(0, ...times)
    if (!last) after(rest, () => begin(step, later))
    else if (rest || step.read || waiting.length) after(rest + step.read, next)
  }
  /** Whatever arrives at this time has arrived. */
  function land(time: number) {
    const still = [...store.getState().trips].filter(
      ([, trip]) => lands(trip) > time
    )
    store.setState({ trips: new Map(still) })
  }

  return {
    ...store,
    stop,
    hear(said, seen = true) {
      const idle = !timers.size
      if (!seen) stop()
      waiting.push(...steps(seen ? newest : null, said))
      newest = said
      if (idle || !seen) next()
    }
  }
}
