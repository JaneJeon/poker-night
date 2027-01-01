// The speaker of the phone or laptop: when it may be used, and what is playing.
import type { Sound } from './sound.ts'
import { audioMark, soundAtContact } from './contact.ts'
import { createTakes } from './takes.ts'
import { loadRecordings, playKnock, type Recordings } from './tape.ts'

export interface Speaker {
  /** Decode the tape without asking to use the device speaker. */
  prepare: () => void
  /** Somebody touched the page or came back to it, so now it may be heard. */
  wake: (touched?: boolean) => void
  /** Begin the knocks now or at the already determined point in a movement. */
  play: (sound: Sound, delay?: number, current?: () => boolean) => void
  /** Stops at once, also what's still to come. */
  hush: () => void
  /** An interrupted contact can stop its remaining knocks. */
  cancel?: (sound: Sound) => void
}

const SAME_TOUCH = 350 // one touch arrives as a pointer, a finger and a click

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

  function prepare() {
    if (recordings || loading) return
    loading = true
    void loadRecordings()
      .then(loaded => {
        recordings = loaded
        audioMark('recording ready')
      })
      .catch(() => undefined)
      .finally(() => {
        loading = false
      })
  }

  function wake(touched = true) {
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
      (asked !== null && now - asked >= SAME_TOUCH)
    ) {
      // After a trip to another app Safari can leave an engine stuck for good. Asking it didn't help, so there's a new one.
      hush()
      void engine?.close().catch(() => undefined)
      engine = null
    }
    returning = false
    asked ??= now
    try {
      engine ??= startEngine()
      // More than one event belongs to the first touch. A later one may be allowed
      // to resume audio even if the earlier resume was rejected or stayed pending.
      void engine.resume().catch(() => undefined)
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
      () => {
        const { knocks, side } = sound
        const start = context.currentTime + delay / 1000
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
      }
    )
  }

  function cancel(sound: Sound) {
    cancelled.add(sound)
    for (const source of playing.get(sound) ?? []) source.stop()
    playing.delete(sound)
  }

  function hush() {
    generation++
    audioMark('stop ' + generation)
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
