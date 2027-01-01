import { expect, type Page } from '@playwright/test'

interface AudioProof {
  runningStarts: number
  offsets: number[]
  startedAt: number[]
  signal: number
  resetSignal: () => void
  tapeFetches: number
  blockedTapeFetches: number
  allowTape: boolean
}
declare global {
  interface Window {
    audioProof: AudioProof
  }
}

/** Listen to the native output graph without changing the game's audio, volume or mute state. */
export async function watchSound(
  page: Page,
  failFirstTape = false,
  sampleEvery = 100,
  tapeDelay = 0
) {
  await page.addInitScript(
    ({ failFirstTape, sampleEvery, tapeDelay }) => {
      const listening = new Map<
        BaseAudioContext,
        { analyser: AnalyserNode; from: number }
      >()
      const proof: AudioProof = (window.audioProof = {
        runningStarts: 0,
        offsets: [],
        startedAt: [],
        signal: 0,
        resetSignal: () => {
          proof.signal = 0
          for (const [engine, observer] of listening)
            observer.from = engine.currentTime
        },
        tapeFetches: 0,
        blockedTapeFetches: 0,
        allowTape: !failFirstTape
      })
      const fetch0 = window.fetch.bind(window)
      window.fetch = async (...args: Parameters<typeof fetch>) => {
        const input = args[0]
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (url.endsWith('.mp3')) {
          proof.tapeFetches++
          if (!proof.allowTape) {
            proof.blockedTapeFetches++
            throw new TypeError('controlled tape network failure')
          }
          if (tapeDelay)
            await new Promise(resolve => setTimeout(resolve, tapeDelay))
        }
        return fetch0(...args)
      }
      const start = Reflect.get(AudioBufferSourceNode.prototype, 'start')
      AudioBufferSourceNode.prototype.start = function (
        when = 0,
        offset = 0,
        duration?: number
      ) {
        if (duration === undefined) start.call(this, when, offset)
        else start.call(this, when, offset, duration)
        if (this.context.state === 'running') {
          proof.runningStarts++
          proof.offsets.push(offset)
          proof.startedAt.push(performance.now())
        }
      }
      const connect = Reflect.get(AudioNode.prototype, 'connect')
      AudioNode.prototype.connect = function (
        this: AudioNode,
        ...args: unknown[]
      ) {
        const result = Reflect.apply(connect, this, args) as AudioNode
        const engine = this.context
        if (args[0] === engine.destination) {
          let observer = listening.get(engine)
          if (!observer) {
            const analyser = engine.createAnalyser()
            // The main thread can miss a short cut. Retain about two thirds of a second of actual audio.
            analyser.fftSize = 32768
            const state = { analyser, from: engine.currentTime }
            observer = state
            listening.set(engine, state)
            const samples = new Float32Array(analyser.fftSize)
            setInterval(() => {
              analyser.getFloatTimeDomainData(samples)
              // Only count audio after the last measurement reset, in the audio engine's own clock.
              const since = Math.max(0, engine.currentTime - state.from)
              const count = Math.min(
                samples.length,
                Math.floor(since * engine.sampleRate)
              )
              for (let i = samples.length - count; i < samples.length; i++)
                proof.signal = Math.max(proof.signal, Math.abs(samples[i]))
            }, sampleEvery)
          }
          Reflect.apply(connect, this, [observer.analyser])
        }
        return result
      }
    },
    { failFirstTape, sampleEvery, tapeDelay }
  )
}

export async function heard(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.audioProof.runningStarts))
    .toBeGreaterThan(0)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.signal))
    .toBeGreaterThan(0.00001)
}

export const starts = (page: Page) =>
  page.evaluate(() => window.audioProof.runningStarts)

/** Each gesture starts one card cut, with a signal on the actual output graph. */
export async function oneCardSound(page: Page, before: number) {
  await expect.poll(() => starts(page)).toBe(before + 1)
  await expect
    .poll(() => page.evaluate(() => window.audioProof.signal))
    .toBeGreaterThan(0.005)
  await page.waitForTimeout(400)
  const proof = await page.evaluate(() => window.audioProof)
  expect(proof.runningStarts).toBe(before + 1)
  expect(proof.offsets.at(-1)).toBeGreaterThan(4.8)
  expect(proof.offsets.at(-1)).toBeLessThan(7.8)
  await page.evaluate(() => {
    window.audioProof.resetSignal()
  })
}
