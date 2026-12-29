// Contacts belong to the actual journeys. A view or quote already out of sight must not sound when its journey is shown later.
import type { StoreApi } from 'zustand/vanilla'
import type { QuotedExchange } from '../../wire.ts'
import type { Step } from '../pace/step.ts'
import { lands, trips, type Trip } from '../pace/trips.ts'
import { movedBetween, type Settled } from '../things/settle.ts'
import type { Things } from '../things/thing.ts'
import type { TableState } from './state.ts'

export function contactsFor(
  store: StoreApi<TableState>,
  after: (ms: number, then: () => void) => void
) {
  let active: Step | null = null
  const mutedSteps = new WeakSet<Step>()
  const mutedExchanges = new WeakSet<QuotedExchange>()

  function land(landed: [string, Trip][]) {
    const still = new Map(store.getState().trips)
    // A thing picked up again on the way is already on another trip.
    for (const [id, trip] of landed)
      if (still.get(id) === trip) still.delete(id)
    store.setState({ trips: still })
  }

  return {
    /** Sets things off and marks each as landed when it is. */
    send(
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
    },
    start(step: Step | null, quote?: QuotedExchange) {
      active = step
      if (step && quote && mutedExchanges.has(quote)) mutedSteps.add(step)
    },
    muteQueued(waiting: readonly Step[]) {
      if (active) mutedSteps.add(active)
      for (const step of waiting) mutedSteps.add(step)
      // There may not be a step yet when a released quote goes out of sight.
      const pending = store.getState().pendingExchange
      if (pending) mutedExchanges.add(pending.quote)
      store.setState(s => ({ soundEpoch: s.soundEpoch + 1 }))
    },
    forStep(step: Step, settled: Settled, instant: boolean) {
      const muted = instant || mutedSteps.has(step)
      const going = trips(
        settled.moved,
        instant ? 'look' : settled.act,
        step.explicitExchange
      )
      if (muted)
        for (const [id, trip] of going)
          going.set(id, { ...trip, sound: 'silent' })
      return {
        going,
        soundState: {
          soundAct: muted ? null : step.act,
          ...(instant ? { soundEpoch: store.getState().soundEpoch + 1 } : {})
        }
      }
    },
    /** An optimistic landing needs confirmation before its contact can be heard. */
    forHand(
      things: Things,
      ms: number,
      more: Partial<TableState>,
      released: string[],
      silent: boolean
    ) {
      const state = store.getState()
      const next = new Map(things.map(t => [t.id, t]))
      const moved = movedBetween(state.things, next).map(m => m.id)
      const pending =
        more.said ||
        state.said ||
        moved.some(id => {
          const before = state.things.find(t => t.id === id)
          return (
            before?.place.startsWith('won:') &&
            next.get(id)?.place.startsWith('stacks:')
          )
        })
      const trip: Trip = {
        delay: 0,
        ms,
        ...(silent ? { sound: 'silent' } : pending ? { sound: 'pending' } : {})
      }
      return new Map([...moved, ...released].map(id => [id, trip]))
    }
  }
}
