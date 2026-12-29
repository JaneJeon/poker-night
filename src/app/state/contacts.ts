// Contacts belong to the actual journeys. A view or quote already out of sight must not sound when its journey is shown later.
import type { StoreApi } from 'zustand/vanilla'
import type { QuotedExchange } from '../../wire.ts'
import type { Step } from '../pace/step.ts'
import { trips, type Trip } from '../pace/trips.ts'
import { movedBetween, type Settled } from '../things/settle.ts'
import type { Things } from '../things/thing.ts'
import type { TableState } from './state.ts'

export function contactsFor(store: StoreApi<TableState>) {
  let active: Step | null = null
  const mutedSteps = new WeakSet<Step>()
  const mutedExchanges = new WeakSet<QuotedExchange>()

  return {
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
