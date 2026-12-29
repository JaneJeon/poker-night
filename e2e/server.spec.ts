// What the server promises about the page, whatever is drawn on it.
import { expect, test } from '@playwright/test'

test.describe('the server', { tag: '@laptop' }, () => {
  test('a link preview gets a picture with a whole address', async ({
    request
  }) => {
    const html = await (
      await request.get('/t/dev', { headers: { host: 'table.test' } })
    ).text()
    const picture = html.match(
      /property="og:image" content="https:\/\/table\.test(\/[^"]+)"/
    )?.[1]
    expect(picture).toBeTruthy()
    const got = await request.get(picture!)
    expect(got.headers()['content-type']).toBe('image/jpeg')
    expect(got.headers()['cache-control']).toContain('immutable')
  })

  test('only its own scripts run, and the link stays here', async ({
    request
  }) => {
    const headers = (await request.get('/t/dev')).headers()
    expect(headers['content-security-policy']).toContain("script-src 'self';")
    expect(headers['referrer-policy']).toBe('no-referrer')
    expect(headers['x-robots-tag']).toBe('noindex, nofollow')
    expect(headers['cache-control']).toBe('no-store')
  })

  test('a caller can’t put anything of its own into the page', async ({
    request
  }) => {
    const host = 'table.test"><script>alert(1)</script>'
    const html = await (await request.get('/', { headers: { host } })).text()
    expect(html).toContain('content="https://table.testscriptalert1script/')
  })

  test('a link to a room that isn’t there says so, and still opens the page', async ({
    request
  }) => {
    const got = await request.get('/t/nothing-of-the-kind')
    expect(got.status()).toBe(404)
    expect(await got.text()).toContain('id="app"')
  })

  test('any other address leads back to the start', async ({ request }) => {
    for (const path of ['/t/dev/other', '/part', '/nothing']) {
      const got = await request.get(path)
      expect(got.status(), path).toBe(404)
      expect(await got.text(), path).toContain('<a href="/"')
    }
  })

  test('nothing comes from anywhere else, and nothing is missing', async ({
    page,
    baseURL
  }) => {
    const elsewhere: string[] = []
    const missing: string[] = []
    page.on(
      'request',
      r =>
        /^https?:/.test(r.url()) &&
        !r.url().startsWith(baseURL!) &&
        elsewhere.push(r.url())
    )
    page.on('response', r => r.status() >= 400 && missing.push(r.url()))
    await page.goto('/solo')
    await page.waitForSelector('.me')
    expect(
      await page.evaluate(() =>
        document.fonts.ready.then(f => [...f].some(x => x.status === 'loaded'))
      )
    ).toBe(true)
    expect(elsewhere).toEqual([])
    expect(missing).toEqual([])
  })
})
