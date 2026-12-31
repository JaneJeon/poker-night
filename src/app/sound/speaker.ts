// The speaker of the phone or laptop: when it may be used, and what is playing.
import type { Sound } from './sound.ts'
import { createTakes } from './takes.ts'
import { loadRecordings, playKnock, type Recordings } from './tape.ts'

export interface Speaker {
  /** Decode the tape without asking to use the device speaker. */
  prepare: () => void
  /** Somebody touched the page or came back to it, so now it may be heard. */
  wake: () => void
  play: (sound: Sound) => void
  /** Stops at once, also what's still to come. */
  hush: () => void
  /** An interrupted contact can stop its remaining knocks. */
  cancel?: (sound: Sound) => void
}

const SAME_TOUCH = 350 // one touch arrives as a pointer, a finger and a click
const WAKING = 400 // the first touch still wakes the engine when its own sound is due

export function createSpeaker(): Speaker {
  const take = createTakes(Math.random)
  const playing = new Map<Sound, Set<AudioBufferSourceNode>>()
  let generation = 0
  const cancelled = new WeakSet<Sound>()
  let engine: AudioContext | null = null
  /** When the engine was asked to run. Null once the page has been away: then asking again may help. */
  let asked: number | null = null
  let recordings: Promise<Recordings | null> | null = null
  let ready: Promise<Recordings | null> = Promise.resolve(null)

  function prepare() {
    return (recordings ??= loadRecordings().catch(() => (recordings = null)))
  }

  function wake() {
    const runs = engine?.state === 'running'
    if (runs && recordings) {
      ready = recordings
      return
    }
    const now = performance.now()
    if (asked !== null && now - asked >= SAME_TOUCH && !runs) {
      // After a trip to another app Safari can leave an engine stuck for good. Asking it didn't help, so there's a new one.
      void engine?.close().catch(() => undefined)
      engine = null
      asked = now
    }
    asked ??= now
    try {
      engine ??= startEngine()
    } catch {
      return
    }
    ready = Promise.all([prepare(), engine.resume()]).then(
      ([loaded]) => loaded,
      () => null
    )
  }

  async function play(sound: Sound) {
    const { knocks, side } = sound
    const due = performance.now()
    const clock = generation
    const context = engine
    const loaded = await ready
    const isLate = performance.now() - due > WAKING
    if (
      !loaded ||
      isLate ||
      clock !== generation ||
      cancelled.has(sound) ||
      context !== engine ||
      engine?.state !== 'running'
    )
      return
    const start = engine.currentTime
    const sources = new Set<AudioBufferSourceNode>()
    playing.set(sound, sources)
    for (const knock of knocks) {
      const when = start + (knock.at - knocks[0].at) / 1000
      const one = take(knock.recording)
      const source = playKnock(engine, loaded, knock, one, side, when)
      sources.add(source)
      source.onended = () => {
        sources.delete(source)
        if (!sources.size) playing.delete(sound)
      }
    }
  }

  function cancel(sound: Sound) {
    cancelled.add(sound)
    for (const source of playing.get(sound) ?? []) source.stop()
    playing.delete(sound)
  }

  function hush() {
    generation++
    for (const sound of playing.keys()) cancel(sound)
    asked = null
  }
  return {
    prepare: () => void prepare(),
    wake,
    play: sound => void play(sound),
    cancel,
    hush
  }
}

/** The page has one. */
export const speaker = createSpeaker()

function startEngine() {
  // The switch on the side of an iPhone silences it, and a call or music goes on beside it.
  const { audioSession } = navigator as WithAudioSession
  if (audioSession) audioSession.type = 'ambient'
  return new AudioContext()
}
type WithAudioSession = Navigator & { audioSession?: { type: string } }
