// When a page may be heard, with an engine that behaves like the one in an iPhone: it runs only after a touch, and can get stuck.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Sound } from '../../src/app/sound/sound.ts'
import { createSpeaker } from '../../src/app/sound/speaker.ts'

/** Whether an engine that's asked to run does so. */
let answers = true
let engines: Engine[] = []
let started: { when: number; stop: () => void }[] = []

class Engine {
  state = 'suspended'
  currentTime = 5
  constructor() {
    engines.push(this)
  }
  resume() {
    if (!answers) return new Promise<void>(() => undefined)
    this.state = 'running'
    return Promise.resolve()
  }
  close() {
    this.state = 'closed'
    return Promise.resolve()
  }
}
class Node {
  stop = vi.fn()
  connect(next: unknown) {
    return next
  }
  start(when: number) {
    started.push({ when, stop: this.stop })
  }
}
const samples = {
  sampleRate: 1000,
  getChannelData: () => new Float32Array(100).fill(1, 60)
}
class Decoder {
  decodeAudioData = () => Promise.resolve(samples)
}

const CLACK: Sound = {
  things: ['white0'],
  side: 0,
  knocks: [240, 290].map(at => {
    return { recording: 'chip', at, loud: 0.6, speed: 1, dull: 0 }
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  answers = true
  engines = []
  started = []
  vi.stubGlobal('AudioContext', Engine)
  vi.stubGlobal('OfflineAudioContext', Decoder)
  for (const node of [
    'AudioBufferSourceNode',
    'BiquadFilterNode',
    'GainNode',
    'StereoPannerNode'
  ])
    vi.stubGlobal(node, Node)
  vi.stubGlobal('fetch', () =>
    Promise.resolve({ arrayBuffer: () => new ArrayBuffer(0) })
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
const aWhile = (ms: number) => vi.advanceTimersByTimeAsync(ms)

it('is silent until the first touch, and the first touch is already heard', async () => {
  const speaker = createSpeaker()
  speaker.play(CLACK)
  await aWhile(1000)
  expect(started).toEqual([])
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(0)
  expect(started.length).toBe(2)
})

it('keeps the knocks of a sound as far apart as they are', async () => {
  const speaker = createSpeaker()
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(0)
  const [first, second] = started.map(s => s.when)
  expect(first).toBe(5)
  expect(second).toBeCloseTo(5.05)
})

it('drops a sound that would come too late', async () => {
  const speaker = createSpeaker()
  answers = false
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(1000)
  answers = true
  speaker.wake()
  await aWhile(1000)
  expect(started).toEqual([])
})

it('replaces an engine that stays stuck after a touch, but not within the same touch', async () => {
  const speaker = createSpeaker()
  answers = false
  speaker.wake()
  speaker.wake()
  await aWhile(20)
  speaker.wake()
  expect(engines.length).toBe(1)
  await aWhile(1000)
  answers = true
  speaker.wake()
  expect(engines.map(e => e.state)).toEqual(['closed', 'running'])
})

it('sound.not-afterwards: stops at once when the page goes away, and asks the same engine again when it is back', async () => {
  const speaker = createSpeaker()
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(0)
  speaker.hush()
  for (const { stop } of started) expect(stop).toHaveBeenCalledOnce()
  engines[0].state = 'interrupted'
  await aWhile(1000)
  speaker.wake()
  expect(engines.map(e => e.state)).toEqual(['running'])
})

it('never starts a sound waiting for the decoder after the page goes away', async () => {
  let decoded!: (value: typeof samples) => void
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = () =>
        new Promise<typeof samples>(resolve => {
          decoded = resolve
        })
    }
  )
  const speaker = createSpeaker()
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(0)
  speaker.hush()
  decoded(samples)
  await aWhile(0)
  expect(started).toEqual([])
})

it('stops a scheduled contact when that very contact is interrupted', async () => {
  const speaker = createSpeaker()
  speaker.wake()
  speaker.play(CLACK)
  await aWhile(0)
  speaker.cancel?.(CLACK)
  expect(started.length).toBe(2)
  for (const { stop } of started) expect(stop).toHaveBeenCalledOnce()
})
