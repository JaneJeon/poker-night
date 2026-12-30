import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'

// Exercise the client's actual retry timers with a controlled transport. The
// real replacement test separately measures the outage delivered to each browser.
test(
  'lost.says-so-plainly: reconnect quickly and show a longer outage',
  { tag: '@phone' },
  async ({ page }, info) => {
    const moment = moments.find(
      m => m.name === 'Before the first hand, you have the deck'
    )!
    await page.clock.install()
    await page.addInitScript(view => {
      const probe = {
        attempts: [] as number[],
        closed: [] as number[],
        warnings: [] as number[],
        connections: 0,
        refusals: 0,
        current: null as TestSocket | null
      }
      class TestSocket {
        static CONNECTING = 0
        static OPEN = 1
        static CLOSING = 2
        readyState = 0
        onmessage: ((event: MessageEvent) => void) | null = null
        onclose: ((event: CloseEvent) => void) | null = null

        constructor() {
          probe.attempts.push(performance.now())
          probe.current = this
          queueMicrotask(() => {
            if (probe.refusals > 0) {
              probe.refusals--
              this.close(1013)
              return
            }
            this.readyState = 1
            probe.connections++
            this.onmessage?.(
              new MessageEvent('message', { data: JSON.stringify(view) })
            )
          })
        }
        send(raw: string) {
          if (raw.includes('"hi"'))
            queueMicrotask(() =>
              this.onmessage?.(
                new MessageEvent('message', { data: '{"hi":1}' })
              )
            )
        }
        close(code = 1000) {
          if (this.readyState === 3) return
          this.readyState = 3
          queueMicrotask(() => {
            probe.closed.push(performance.now())
            this.onclose?.(new CloseEvent('close', { code }))
          })
        }
      }
      Object.assign(window, { retryProbe: probe, WebSocket: TestSocket })
    }, moment.view)
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.cloth .buttons').first()).toBeVisible()
    await page.evaluate(() => {
      const app = document.getElementById('app')!
      const { retryProbe } = window as unknown as {
        retryProbe: { warnings: number[] }
      }
      new MutationObserver(() => {
        if (app.innerText.includes('Connection lost'))
          retryProbe.warnings.push(performance.now())
      }).observe(app, { childList: true, characterData: true, subtree: true })
    })
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500))
    const state = () =>
      page.evaluate(() => {
        const { attempts, closed, connections, warnings } = (
          window as unknown as {
            retryProbe: {
              attempts: number[]
              closed: number[]
              connections: number
              warnings: number[]
            }
          }
        ).retryProbe
        return { attempts, closed, connections, warnings }
      })
    const disconnect = (refusals: number) =>
      page.evaluate(count => {
        const probe = (
          window as unknown as {
            retryProbe: {
              refusals: number
              current: { close(code: number): void }
            }
          }
        ).retryProbe
        probe.refusals = count
        probe.current.close(1012)
      }, refusals)
    const before = await state()
    const shortRefusals = 5
    await disconnect(shortRefusals)
    for (let i = 0; i <= shortRefusals; i++) {
      await expect
        .poll(async () => (await state()).closed.length)
        .toBe(before.closed.length + i + 1)
      await page.clock.runFor(i ? 250 : 120)
      await expect
        .poll(async () => (await state()).attempts.length)
        .toBe(before.attempts.length + i + 1)
    }
    const short = await state()
    expect(short.connections).toBe(2)
    const delays = short.attempts
      .slice(before.attempts.length)
      .map((time, i) => time - short.closed[before.closed.length + i])
    expect(delays[0]).toBeGreaterThanOrEqual(0)
    expect(delays[0]).toBeLessThanOrEqual(120.001)
    for (const delay of delays.slice(1)) expect(delay).toBeCloseTo(250, 3)
    const timing = JSON.stringify({
      refused: shortRefusals,
      browserDelaysMs: delays
    })
    console.log('Controlled retry: ' + timing)
    await info.attach('short outage attempts', {
      body: timing,
      contentType: 'application/json'
    })
    await page.clock.runFor(650)
    expect((await state()).warnings).toEqual([])
    await expect(page.locator('#app')).not.toContainText('Connection lost')
    await expect(page.locator('.cloth .buttons').first()).toBeVisible()

    await disconnect(Number.POSITIVE_INFINITY)
    await page.clock.runFor(3300)
    await expect(page.locator('#app')).toContainText('Connection lost')
    await expect
      .poll(async () => (await state()).warnings.length)
      .toBeGreaterThan(0)
    await page.evaluate(() => {
      ;(
        window as unknown as { retryProbe: { refusals: number } }
      ).retryProbe.refusals = 0
    })
    await page.clock.runFor(5000)
    await expect.poll(async () => (await state()).connections).toBe(3)
    await expect(page.locator('#app')).not.toContainText('Connection lost')
    await expect(page.locator('.cloth .buttons').first()).toBeVisible()
  }
)
