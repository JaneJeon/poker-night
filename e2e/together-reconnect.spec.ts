import { expect, test, type WebSocketRoute } from '@playwright/test'
import { moments } from './moments.ts'

// A replacement can be ready just after a reconnect attempt. Keep attempting within the quiet period,
// but the warning must still appear if the next server takes longer than that period.
test(
  'lost.says-so-plainly: reconnect quickly and show a longer outage',
  { tag: '@phone' },
  async ({ page }, info) => {
    const moment = moments.find(
      m => m.name === 'Before the first hand, you have the deck'
    )!
    let current: WebSocketRoute | undefined
    let availableAt = 0
    let connections = 0
    let attempts = 0
    const times: number[] = []
    await page.routeWebSocket(/\/ws\//, ws => {
      attempts++
      times.push(Date.now())
      if (Date.now() < availableAt) {
        void ws.close({ code: 1013 })
        return
      }
      current = ws
      connections++
      ws.onMessage(raw => {
        if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(moment.view))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.me .purse')).toBeVisible()
    const lost: string[] = []
    await page.exposeFunction('noticedLoss', () => lost.push('Connection lost'))
    await page.evaluate(() => {
      const app = document.getElementById('app')!
      new MutationObserver(() => {
        if (app.innerText.includes('Connection lost'))
          void (
            window as unknown as { noticedLoss(): Promise<void> }
          ).noticedLoss()
      }).observe(app, { childList: true, subtree: true })
    })
    const first = attempts
    const shortStarted = Date.now()
    availableAt = shortStarted + 1450
    await current!.close({ code: 1012 })
    await expect.poll(() => connections).toBe(2)
    expect(attempts - first).toBeGreaterThanOrEqual(4)
    const timing = JSON.stringify({
      readyMs: 1450,
      attemptsMs: times.slice(first).map(t => t - shortStarted)
    })
    console.log('Short outage: ' + timing)
    await info.attach('short outage attempts', {
      body: timing,
      contentType: 'application/json'
    })
    await page.waitForTimeout(650)
    expect(lost).toEqual([])
    await expect(page.locator('.me .purse')).toBeVisible()

    availableAt = Date.now() + 3300
    await current!.close({ code: 1012 })
    await expect(page.locator('#app')).toContainText('Connection lost')
    await expect.poll(() => connections).toBe(3)
    await expect(page.locator('#app')).not.toContainText('Connection lost')
    await expect(page.locator('.me .purse')).toBeVisible()
  }
)
