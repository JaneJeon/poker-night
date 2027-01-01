// Listen to actual physical contacts and the paced check. A reconstruction is silent.
import type { StoreApi } from 'zustand/vanilla'
import type { Layout } from '../layout/layout.ts'
import type { Trip } from '../pace/trips.ts'
import { carriesCard } from '../state/grip.ts'
import type { TableState } from '../state/state.ts'
import { heard } from './heard.ts'
import type { Sound } from './sound.ts'
import type { Speaker } from './speaker.ts'

const TOUCHES = ['pointerdown', 'pointerup', 'touchend', 'click']
const FIRST = { capture: true, passive: true }

/** An optimistic flight may reach its destination only after the matching act was accepted. */
function accepted(before: TableState, now: TableState, sound: Sound) {
  const [a, b] = [before.table, now.table]
  if (!a || !b || a.me !== b.me) return false
  const news = b.news
  const did = b.hand?.did
  if (
    sound.things.some(id =>
      before.things.find(t => t.id === id)?.place.startsWith('won:')
    )
  )
    return (
      !!b.hand?.over?.stacked?.includes(b.me!) &&
      !a.hand?.over?.stacked?.includes(b.me!)
    )
  if (
    sound.things.some(
      id => now.things.find(t => t.id === id)?.place === `bet:${b.me}`
    )
  )
    return now.soundAct === 'bet' && did?.id === b.me && did !== a.hand?.did
  return (
    !!news &&
    news.n > (a.news?.n ?? 0) &&
    news.who === b.me &&
    (news.k === 'swap' || news.k === 'lend')
  )
}

interface Planned {
  sound: Sound
  trips: Map<string, Trip>
  timer?: ReturnType<typeof setTimeout>
  started: boolean
}

export function listen(
  store: StoreApi<TableState>,
  layout: () => Layout,
  speaker: Speaker
): () => void {
  const plans = new Set<Planned>()
  function cancel(plan: Planned) {
    clearTimeout(plan.timer)
    if (plan.started) speaker.cancel?.(plan.sound)
    plans.delete(plan)
  }
  function hush() {
    for (const plan of plans) cancel(plan)
    speaker.hush()
  }
  const ignore = store.subscribe((now, was) => {
    if (now.soundEpoch !== was.soundEpoch) {
      if (was.table) hush()
      return
    }
    // Replacing a trip interrupts it even if the replacement is silent. Removing it naturally lets its tail finish.
    for (const plan of plans) {
      if (!plan.trips.size) continue
      const replaced = [...plan.trips].filter(
        ([id, trip]) =>
          (now.trips.has(id) && now.trips.get(id) !== trip) ||
          !!(now.hand?.moved && carriesCard(now.hand, id))
      )
      if (replaced.length) {
        if (plan.started) cancel(plan)
        else for (const [id] of replaced) plan.trips.delete(id)
      }
      if (!plan.trips.size) cancel(plan)
      else if (
        plan.started &&
        [...plan.trips].every(([id, trip]) => now.trips.get(id) !== trip)
      )
        plans.delete(plan)
    }
    if (document.hidden || !now.table) return
    if (
      now.trips === was.trips &&
      now.table === was.table &&
      now.contact === was.contact
    )
      return
    const here = layout()
    for (const sound of heard(was, now, here, Math.random)) {
      if (sound.contact) {
        if (now.contact?.kind === 'card turn') {
          // The public turn already happened. A later personal grip cannot
          // withdraw it while the same visible table waits for the speaker.
          speaker.play(sound)
          continue
        }
        speaker.play(sound, 0, () => {
          const seen = store.getState()
          return (
            seen.contact === now.contact &&
            (now.contact?.kind !== 'chip part' || seen.pointed === now.pointed)
          )
        })
        continue
      }
      const trips = new Map(sound.things.map(id => [id, now.trips.get(id)!]))
      const plan: Planned = { sound, trips, started: false }
      plans.add(plan)
      function play() {
        const state = store.getState()
        if (document.hidden) return cancel(plan)
        const active = new Map(
          [...plan.trips].filter(([id, trip]) => state.trips.get(id) === trip)
        )
        if (sound.things.length && !active.size) return cancel(plan)
        if (
          [...active.values()].some(t => t.sound === 'pending') &&
          !accepted(was, state, sound)
        )
          return cancel(plan)
        // The remaining chips may be fewer than the original handful.
        if (active.size !== sound.things.length) {
          const remaining = heard(
            was,
            { ...now, trips: active },
            here,
            Math.random
          )
          const contact = remaining.find(s => !s.contact && s.things.length)
          if (!contact) return cancel(plan)
          plan.sound = contact
        }
        plan.started = true
        speaker.play(plan.sound)
        const pickedUp = sound.things.every(
          id => now.things.find(t => t.id === id)?.place === 'fingers'
        )
        // Leaving the stack is itself a contact, even if the next flight starts in the same tap.
        if (pickedUp || !plan.trips.size) plans.delete(plan)
      }
      const wait = sound.knocks[0].at
      if (wait) plan.timer = setTimeout(play, wait)
      else play()
    }
  })
  const looked = () => (document.hidden ? hush() : speaker.wake(false))
  const touched = (e: Event) => {
    if (e.type !== 'pointerdown' || (e as PointerEvent).pointerType === 'mouse')
      speaker.wake()
  }
  // Decoding is silent and does not require the first gesture to unlock the speaker.
  speaker.prepare()
  window.addEventListener('keydown', touched, FIRST)
  document.addEventListener('visibilitychange', looked)
  window.addEventListener('pagehide', hush)
  const returned = () => speaker.wake(false)
  window.addEventListener('pageshow', returned)
  for (const touch of TOUCHES) document.addEventListener(touch, touched, FIRST)
  return () => {
    ignore()
    hush()
    window.removeEventListener('keydown', touched, FIRST)
    document.removeEventListener('visibilitychange', looked)
    window.removeEventListener('pagehide', hush)
    window.removeEventListener('pageshow', returned)
    for (const touch of TOUCHES)
      document.removeEventListener(touch, touched, FIRST)
  }
}
