// What is heard belongs to a thing on its way. What happened while nobody looked at the page isn't heard later.
import type { StoreApi } from 'zustand/vanilla'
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
      const previous = store.getState()
      const now = new Map(previous.trips)
      const sent = new Map<string, Trip>()
      for (const [id, trip] of going) {
        const old = previous.trips.get(id)
        // A chip that was still arriving has not reached this place merely
        // because its destination changed to another spot in the same place.
        if (trip.within && old && !old.within) {
          const { within: _, ...incoming } = trip
          sent.set(id, incoming)
        } else sent.set(id, trip)
        now.set(id, sent.get(id)!)
      }
      store.setState({ ...more, things, trips: now })
      const times = [...new Set([...sent.values()].map(lands))]
      for (const time of times)
        after(time, () => land([...sent].filter(([, t]) => lands(t) === time)))
      return Math.max(0, ...times)
    },
    start(step: Step | null) {
      active = step
    },
    mute(waiting: readonly Step[]) {
      if (active) mutedSteps.add(active)
      for (const step of waiting) mutedSteps.add(step)
      store.setState(s => ({ soundEpoch: s.soundEpoch + 1 }))
    },
    forStep(step: Step, settled: Settled) {
      const isLook = settled.act === 'look'
      const muted = isLook || mutedSteps.has(step)
      const going = trips(settled, settled.act)
      if (muted)
        for (const [id, trip] of going)
          going.set(id, { ...trip, sound: 'silent' })
      const { soundEpoch } = store.getState()
      return {
        going,
        soundState: {
          soundAct: muted ? null : step.act,
          soundEpoch: isLook ? soundEpoch + 1 : soundEpoch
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
      const moves = movedBetween(state.things, next)
      const moved = moves.map(m => m.id)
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
      return new Map(
        [...moved, ...released].map(id => {
          const move = moves.find(m => m.id === id)
          const chip = next.get(id)?.is === 'chip'
          return [
            id,
            chip && move && move.from === move.to
              ? { ...trip, within: true as const }
              : trip
          ]
        })
      )
    }
  }
}
