// Listens to a table: what sets off there is heard when it arrives.
import type { StoreApi } from 'zustand/vanilla'
import type { Layout } from '../layout/layout.ts'
import type { TableState } from '../state/state.ts'
import { heard } from './heard.ts'
import type { Sound } from './sound.ts'
import type { Speaker } from './speaker.ts'

/** An iPhone lets a page make sounds from the moment a finger lifts, not from when it lands. */
const TOUCHES = ['pointerup', 'touchend', 'click', 'keydown']
const FIRST = { capture: true, passive: true }

/** What it returns ends it. */
export function listen(
  store: StoreApi<TableState>,
  layout: () => Layout,
  speaker: Speaker
): () => void {
  const timers = new Set<ReturnType<typeof setTimeout>>()
  /** What each thing will be heard as next. When it's picked up again on its way, that's no longer its landing. */
  const awaited = new Map<string, Sound>()

  const ignore = store.subscribe((now, was) => {
    if (document.hidden || !now.table) return
    if (now.trips === was.trips && now.table === was.table) return
    heard(was, now, layout(), Math.random).forEach(plan)
  })
  function plan(sound: Sound) {
    for (const id of sound.things) awaited.set(id, sound)
    const wait = sound.knocks[0].at
    if (!wait) return speaker.play(sound)
    const timer = setTimeout(() => {
      timers.delete(timer)
      const arrives = sound.things.some(id => awaited.get(id) === sound)
      if (arrives) speaker.play(sound)
    }, wait)
    timers.add(timer)
  }
  function hush() {
    timers.forEach(clearTimeout)
    timers.clear()
    speaker.hush()
  }
  /** What happened while nobody looked isn't heard afterwards. */
  const looked = () => (document.hidden ? hush() : speaker.wake())

  document.addEventListener('visibilitychange', looked)
  for (const touch of TOUCHES)
    document.addEventListener(touch, speaker.wake, FIRST)
  return () => {
    ignore()
    hush()
    document.removeEventListener('visibilitychange', looked)
    for (const touch of TOUCHES)
      document.removeEventListener(touch, speaker.wake, FIRST)
  }
}
