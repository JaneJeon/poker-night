// The recordings. They're all on one tape, one after the other, and cuts.json says where each one is.
import tape from '../../../art/tape.mp3'
import type { Knock } from './sound.ts'
import type { Take } from './takes.ts'

export interface Recordings {
  samples: AudioBuffer
  /** Where the tape begins, in seconds: browsers put some silence before it. */
  zero: number
}
const BLIP = 0.05 // so far into the tape there's a blip, to find its beginning by

export async function loadRecordings(): Promise<Recordings> {
  const file = await fetch(tape)
  if (!file.ok) throw new Error('Could not load the recordings')
  const decoder = new OfflineAudioContext(1, 1, 44100)
  const samples = await decoder.decodeAudioData(await file.arrayBuffer())
  const blip = samples.getChannelData(0).findIndex(s => Math.abs(s) >= 0.35)
  if (blip < 0) throw new Error('The tape has no starting mark')
  return { samples, zero: blip / samples.sampleRate - BLIP }
}

const BRIGHT = 2600 // what's above this many hertz in a knock is bright

/** Plays one recording at a moment of the engine's own clock. */
export function playKnock(
  engine: BaseAudioContext,
  { samples, zero }: Recordings,
  { loud, speed, dull }: Knock,
  take: Take,
  side: number,
  when: number
): AudioBufferSourceNode {
  const source = new AudioBufferSourceNode(engine, {
    buffer: samples,
    playbackRate: speed * take.speed
  })
  const tone = new BiquadFilterNode(engine, {
    type: 'highshelf',
    frequency: BRIGHT,
    gain: take.bright - dull
  })
  const volume = new GainNode(engine, { gain: loud * take.loud })
  source.connect(tone).connect(volume)
  const place = engine.createStereoPanner?.()
  if (place) {
    place.pan.value = side
    volume.connect(place).connect(engine.destination)
  } else volume.connect(engine.destination)
  source.start(when, Math.max(0, zero + take.start), take.long)
  return source
}
