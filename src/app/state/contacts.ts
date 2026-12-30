// What is heard belongs to a thing on its way. What happened while nobody looked at the page isn't heard later.
import type { StoreApi } from 'zustand/vanilla'
import type { Step } from '../pace/step.ts'
import { lands, trips, type Trip } from '../pace/trips.ts'
import { movedBetween, type Settled } from '../things/settle.ts'
import { isCard, type Things } from '../things/thing.ts'
import type { PhysicalContact, TableState } from './state.ts'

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
      const now = new Map([...store.getState().trips, ...going])
      store.setState({ ...more, things, trips: now })
      const times = [...new Set([...going.values()].map(lands))]
      for (const time of times)
        after(time, () => land([...going].filter(([, t]) => lands(t) === time)))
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
      const { soundEpoch, things } = store.getState()
      const contact =
        !muted && settled.act === 'turn'
          ? turnedInPlace(things, settled.things)
          : null
      return {
        going,
        soundState: {
          soundAct: muted ? null : step.act,
          contact,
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

/** The shown sides can turn over while the cards stay exactly where they were. The face itself is private data. */
function turnedInPlace(before: Things, after: Things): PhysicalContact | null {
  const ids = after.flatMap((t, i) => {
    const was = before[i]
    return isCard(t) &&
      isCard(was) &&
      was.place === t.place &&
      was.spot === t.spot &&
      was.up !== t.up
      ? [t.id]
      : []
  })
  return ids.length ? { kind: 'card turn', ids } : null
}
