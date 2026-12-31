import { expect, type Page } from '@playwright/test'

interface AudioProof {
  runningStarts: number
  offsets: number[]
  signal: number
  blockedTapeFetches: number
  allowTape: boolean
}
declare global {
  interface Window {
    audioProof: AudioProof
  }
}

/** Listen to the native output graph without changing the game's audio, volume or mute state. */
export async function watchSound(page: Page, failFirstTape = false) {
  await page.addInitScript(failFirstTape => {
    const proof: AudioProof = (window.audioProof = {
      runningStarts: 0,
      offsets: [],
      signal: 0,
      blockedTapeFetches: 0,
      allowTape: !failFirstTape
    })
    if (failFirstTape) {
      const fetch0 = window.fetch.bind(window)
      window.fetch = (...args: Parameters<typeof fetch>) => {
        const input = args[0]
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (!proof.allowTape && url.endsWith('.mp3')) {
          proof.blockedTapeFetches++
          return Promise.reject(
            new TypeError('controlled tape network failure')
          )
        }
        return fetch0(...args)
      }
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
      }
    }
    const connect = Reflect.get(AudioNode.prototype, 'connect')
    const analysers = new WeakMap<BaseAudioContext, AnalyserNode>()
    AudioNode.prototype.connect = function (
      this: AudioNode,
      ...args: unknown[]
    ) {
      const result = Reflect.apply(connect, this, args) as AudioNode
      const engine = this.context
      if (args[0] === engine.destination) {
        let analyser = analysers.get(engine)
        if (!analyser) {
          analyser = engine.createAnalyser()
          analyser.fftSize = 1024
          analysers.set(engine, analyser)
          const samples = new Float32Array(analyser.fftSize)
          const listening = analyser
          setInterval(() => {
            listening.getFloatTimeDomainData(samples)
            for (const sample of samples)
              proof.signal = Math.max(proof.signal, Math.abs(sample))
          }, 12)
        }
        Reflect.apply(connect, this, [analyser])
      }
      return result
    }
  }, failFirstTape)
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
    .toBeGreaterThan(0.00001)
  await page.waitForTimeout(400)
  const proof = await page.evaluate(() => window.audioProof)
  expect(proof.runningStarts).toBe(before + 1)
  expect(proof.offsets.at(-1)).toBeGreaterThan(4.8)
  expect(proof.offsets.at(-1)).toBeLessThan(7.8)
  await page.evaluate(() => {
    window.audioProof.signal = 0
  })
}
