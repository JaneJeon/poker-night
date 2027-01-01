// The speaker of the phone or laptop: when it may be used, and what is playing.
import type { Sound } from './sound.ts'
import { audioMark, soundAtContact } from './contact.ts'
import { createTakes } from './takes.ts'
import { loadRecordings, playKnock, type Recordings } from './tape.ts'

export interface Speaker {
  /** Decode the tape without asking to use the device speaker. */
  prepare: () => void
  /** Somebody touched the page or came back to it, so now it may be heard. */
  wake: (touched?: boolean, retry?: boolean) => void
  /** Begin the knocks now or at the already determined point in a movement. */
  play: (sound: Sound, delay?: number, current?: () => boolean) => void
  /** Stops at once, also what's still to come. */
  hush: () => void
  /** An interrupted contact can stop its remaining knocks. */
  cancel?: (sound: Sound) => void
}

const RETRY_AFTER = 350 // a distinct gesture can recover an engine that still has not started

export function createSpeaker(): Speaker {
  const take = createTakes(Math.random)
  const playing = new Map<Sound, Set<AudioBufferSourceNode>>()
  let generation = 0
  const cancelled = new WeakSet<Sound>()
  let engine: AudioContext | null = null
  /** When the engine was asked to run. Null once the page has been away: then asking again may help. */
  let asked: number | null = null
  let returning = false
  let recordings: Recordings | null = null
  let loading = false
  const waiters = new Set<() => void>()
  const notifyReady = () => {
    for (const check of [...waiters]) check()
  }
  function onReady(check: () => void) {
    waiters.add(check)
    return () => waiters.delete(check)
  }

  function prepare() {
    if (recordings || loading) return
    loading = true
    void loadRecordings()
      .then(loaded => {
        recordings = loaded
        audioMark('recording ready')
        notifyReady()
      })
      .catch(() => undefined)
      .finally(() => {
        loading = false
      })
  }

  function wake(touched = true, retry = false) {
    if (document.hidden) return
    prepare()
    if (engine?.state === 'running') {
      returning = false
      return
    }
    if (!touched) {
      if (!engine || engine.state === 'closed') return
      returning = true
      void engine.resume().catch(() => undefined)
      return
    }
    const now = performance.now()
    if (
      returning ||
      engine?.state === 'closed' ||
      (!retry && asked !== null && now - asked >= RETRY_AFTER)
    ) {
      // After a trip to another app Safari can leave an engine stuck for good. Asking it didn't help, so there's a new one.
      hush()
      void engine?.close().catch(() => undefined)
      engine = null
    }
    returning = false
    asked ??= now
    try {
      if (!engine) {
        engine = startEngine()
        const context = engine
        context.addEventListener('statechange', () => {
          if (engine === context) notifyReady()
        })
      }
      // More than one event belongs to the first touch. A later one may be allowed
      // to resume audio even if the earlier resume was rejected or stayed pending.
      void engine.resume().then(notifyReady, () => undefined)
    } catch {
      return
    }
  }

  function play(sound: Sound, delay = 0, current = () => true) {
    const clock = generation
    const context = engine
    audioMark(
      'play ' +
        clock +
        ' ' +
        (context?.state ?? 'no engine') +
        ' delay ' +
        Math.round(delay)
    )
    if (!context || !sound.knocks.length) return
    // Inspect the current engine and decoded recording, not the result of one
    // resume attempt. An early failure can be followed by a working resume.
    soundAtContact(
      () =>
        !document.hidden &&
        clock === generation &&
        !cancelled.has(sound) &&
        context === engine &&
        current(),
      () => !!recordings && context.state === 'running',
      remaining => {
        const { knocks, side } = sound
        const start = context.currentTime + remaining / 1000
        const sources = new Set<AudioBufferSourceNode>()
        playing.set(sound, sources)
        for (const knock of knocks) {
          const when = start + (knock.at - knocks[0].at) / 1000
          const one = take(knock.recording)
          const source = playKnock(context, recordings!, knock, one, side, when)
          sources.add(source)
          source.onended = () => {
            sources.delete(source)
            if (!sources.size) playing.delete(sound)
          }
        }
      },
      delay,
      onReady
    )
  }

  function cancel(sound: Sound) {
    cancelled.add(sound)
    for (const source of playing.get(sound) ?? []) source.stop()
    playing.delete(sound)
    notifyReady()
  }

  function hush() {
    generation++
    audioMark('stop ' + generation)
    notifyReady()
    for (const sound of playing.keys()) cancel(sound)
    asked = null
  }
  return {
    prepare,
    wake,
    play,
    cancel,
    hush
  }
}

/** The page has one. */
export const speaker = createSpeaker()

function startEngine() {
  // The switch on the side of an iPhone silences it, and a call or music goes on beside it.
  const { audioSession } = navigator as WithAudioSession
  try {
    if (audioSession) audioSession.type = 'ambient'
  } catch {
    /* The browser can still play the recordings. */
  }
  return new AudioContext()
}
type WithAudioSession = Navigator & { audioSession?: { type: string } }

/** A new physical gesture is distinct from its later activation events. */
export function gestureWake(speaker: Speaker) {
  let attempted = false
  return (event: Event) => {
    if (event.type === 'pointerdown') {
      const pointer = event as PointerEvent
      if (pointer.isPrimary) attempted = false
      if (pointer.pointerType !== 'mouse') return
    } else if (event.type === 'touchstart') {
      if (!('PointerEvent' in window)) attempted = false
      return
    } else if (event.type === 'keydown' && !(event as KeyboardEvent).repeat) {
      attempted = false
    }
    speaker.wake(true, attempted)
    // A standalone click (including assistive activation) can itself
    // start a fresh attempt. Click is the last event of a pointer tap.
    attempted = event.type !== 'click'
  }
}
