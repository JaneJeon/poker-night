// The speaker of the phone or laptop: when it may be used, and what is playing.
import type { Sound } from './sound.ts'
import { createTakes } from './takes.ts'
import { loadRecordings, playKnock, type Recordings } from './tape.ts'

export interface Speaker {
  /** Somebody touched the page or came back to it, so now it may be heard. */
  wake: () => void
  play: (sound: Sound) => void
  /** Stops at once, also what's still to come. */
  hush: () => void
}

const SAME_TOUCH = 350 // one touch arrives as a pointer, a finger and a click
const WAKING = 400 // the first touch still wakes the engine when its own sound is due

export function createSpeaker(): Speaker {
  const take = createTakes(Math.random)
  const playing = new Set<AudioBufferSourceNode>()
  let engine: AudioContext | null = null
  /** When the engine was asked to run. Null once the page has been away: then asking again may help. */
  let asked: number | null = null
  let recordings: Promise<Recordings | null> | null = null
  let ready: Promise<Recordings | null> = Promise.resolve(null)

  function wake() {
    const runs = engine?.state === 'running'
    if (runs && recordings) return
    const now = performance.now()
    if (asked !== null && now - asked < SAME_TOUCH) return
    if (asked !== null && !runs) {
      // After a trip to another app Safari can leave an engine stuck for good. Asking it didn't help, so there's a new one.
      void engine?.close()
      engine = null
    }
    asked = now
    engine ??= startEngine()
    recordings ??= loadRecordings().catch(() => (recordings = null))
    ready = Promise.all([recordings, engine.resume()]).then(
      ([loaded]) => loaded,
      () => null
    )
  }

  async function play({ knocks, side }: Sound) {
    const due = performance.now()
    const loaded = await ready
    const isLate = performance.now() - due > WAKING
    if (!loaded || isLate || engine?.state !== 'running') return
    const start = engine.currentTime
    for (const knock of knocks) {
      const when = start + (knock.at - knocks[0].at) / 1000
      const one = take(knock.recording)
      const source = playKnock(engine, loaded, knock, one, side, when)
      playing.add(source)
      source.onended = () => playing.delete(source)
    }
  }

  function hush() {
    for (const source of playing) source.stop()
    playing.clear()
    asked = null
  }
  return { wake, play: sound => void play(sound), hush }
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
