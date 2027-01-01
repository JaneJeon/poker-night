// Leaving and returning through the browser while a single-player game stays saved.
import { chromium, expect, test, type Page } from '@playwright/test'
import { moments } from './moments.ts'
import { kept, yourTurn } from './solo.ts'

const BROWSERS = ['@phone', '@firefox', '@finger']

for (const entry of ['title', 'direct']) {
  test(
    `leave.goes-to-title: Leave in one press keeps the game (${entry})`,
    { tag: BROWSERS },
    async ({ page }) => {
      const previous = '/?lang=en&as=leave&previous=1'
      const table = yourTurn()
      await page.goto(previous)
      await page.evaluate(table => {
        localStorage.setItem(
          'react-sololeave',
          JSON.stringify({ table, wants: null })
        )
      }, table)
      const start = page.getByRole('button', { name: 'Single Player' })
      const menu = page.getByRole('dialog', { name: 'Menu' })
      const lines = page.getByRole('button', { name: 'Menu' })
      if (entry === 'title') await start.click()
      else await page.goto('/solo?lang=en&as=leave')
      await expect(lines).toBeVisible()
      await lines.click()
      await expect(menu).toBeVisible()
      await menu.getByRole('button', { name: 'Leave', exact: true }).click()
      await expect(
        page.getByRole('button', { name: 'Resume Single Player', exact: true })
      ).toBeVisible()
      await expect(page).toHaveURL(
        entry === 'title' ? previous : '/?lang=en&as=leave'
      )
      if (entry === 'direct') {
        await page.goBack()
        await expect(page).toHaveURL('/solo?lang=en&as=leave')
        await expect(lines).toBeVisible()
        await expect(menu).toHaveCount(0)
        await page.goBack()
        await expect(page).toHaveURL(previous)
      }
      await start.click()
      await expect(lines).toBeVisible()
      expect(await kept(page)).toEqual(table)
    }
  )
}

for (const action of ['Close', 'Leave']) {
  test(
    `corner.follows-history: ${action} handles extra corner entries from older builds`,
    { tag: BROWSERS },
    async ({ page }) => {
      await page.goto('/?lang=en')
      const start = page.getByRole('button', { name: 'Single Player' })
      await start.click()
      await page.getByRole('button', { name: 'Menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await expect(menu).toBeVisible()
      // Older versions could add another corner entry after reload or Forward.
      await page.evaluate(() => history.pushState(history.state, ''))
      await page.reload()
      await expect(menu).toBeVisible()
      await menu.getByRole('button', { name: action, exact: true }).click()
      if (action === 'Close') {
        await expect(menu).toHaveCount(0)
        await expect(page).toHaveURL('/solo?lang=en')
        await page.goBack()
      }
      await expect(start).toBeVisible()
      await expect(page).toHaveURL('/?lang=en')
    }
  )
}

test(
  'leave.goes-to-title: a link to single player preserves the previous site',
  { tag: BROWSERS },
  async ({ page, baseURL }) => {
    const invitation = 'http://invitation.test/'
    await page.route(invitation, route =>
      route.fulfill({
        contentType: 'text/html',
        body: `<a href="${baseURL}/solo?lang=en">Open single player</a>`
      })
    )
    await page.goto(invitation)
    const link = page.getByRole('link', { name: 'Open single player' })
    await link.click()
    const lines = page.getByRole('button', { name: 'Menu' })
    await expect(lines).toBeVisible()
    await page.goBack()
    await expect(link).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await lines.click()
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('button', { name: 'Leave', exact: true })
      .click()
    const start = page.getByRole('button', { name: 'Single Player' })
    await expect(start).toBeVisible()
    await page.goBack()
    await expect(lines).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    await page.goBack()
    await expect(link).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
    await page.goForward()
    await expect(start).toBeVisible()
    expect(await page.goForward()).toBeNull()
    await expect(start).toBeVisible()
  }
)

test(
  'corner.follows-history: Back, Forward and Reload restore the corner in single player',
  { tag: BROWSERS },
  async ({ page }) => {
    await page.goto('/?lang=en')
    const start = page.getByRole('button', { name: 'Single Player' })
    const lines = page.getByRole('button', { name: 'Menu' })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await start.click()
    await expect(lines).toBeVisible()
    await lines.click()
    await expect(menu).toBeVisible()
    const length = await page.evaluate(() => history.length)
    await page.goBack()
    await expect(menu).toHaveCount(0)
    await expect(page).toHaveURL('/solo?lang=en')
    await page.goForward()
    await expect(menu).toBeVisible()
    await page.reload()
    await expect(menu).toBeVisible()
    expect(await page.evaluate(() => history.length)).toBe(length)
    await page.goBack()
    await expect(menu).toHaveCount(0)
    await page.reload()
    await expect(lines).toBeVisible()
    await expect(menu).toHaveCount(0)
    await page.goBack()
    await expect(start).toBeVisible()
    await page.goForward()
    await expect(lines).toBeVisible()
    await page.goForward()
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Leave', exact: true }).click()
    await expect(start).toBeVisible()
  }
)

const titleURL = '/?lang=en&as=leave'
const soloURL = '/solo?lang=en&as=leave'
const sealedURL = '/t/dev?lang=en&as=leave'

async function sealedRoom(page: Page) {
  await page.routeWebSocket(/\/ws\//, ws => {
    ws.onMessage(raw => {
      if (String(raw).includes('"hi"')) ws.send('{"hi":1}')
    })
    ws.send(
      JSON.stringify({
        v: 1,
        sealed: [
          { name: 'One', net: 4 },
          { name: 'Two', net: -4 }
        ],
        me: null,
        players: [],
        hand: null,
        skipIn: {}
      })
    )
  })
  await page.route('**/rooms/known', route => route.fulfill({ json: ['over'] }))
}

for (const old of [
  'flag',
  'via entry',
  'orphan corner',
  'replaced title'
] as const) {
  test(
    `leave.goes-to-title: a sealed room behind solo (${old})`,
    { tag: BROWSERS },
    async ({ page }) => {
      await sealedRoom(page)
      if (old === 'replaced title') {
        // Replacement reuses the title's slot key but not the entry's ID. A stale
        // structured departure must not authenticate the new sealed entry there.
        await page.goto(titleURL)
        const title = await page.evaluate(() => ({
          key: window.navigation.currentEntry!.key,
          id: window.navigation.currentEntry!.id,
          to: '/solo?lang=en&as=leave'
        }))
        await page.evaluate(url => location.replace(url), sealedURL)
        await expect(
          page.getByRole('button', { name: 'Play again' })
        ).toBeVisible()
        const replacement = await page.evaluate(() => ({
          key: window.navigation.currentEntry!.key,
          id: window.navigation.currentEntry!.id
        }))
        expect(replacement.key).toBe(title.key)
        expect(replacement.id).not.toBe(title.id)
        await page.evaluate(
          title => sessionStorage.setItem('via', JSON.stringify(title)),
          title
        )
      } else {
        await page.goto(sealedURL)
        await expect(
          page.getByRole('button', { name: 'Play again' })
        ).toBeVisible()
        if (old === 'flag')
          await page.evaluate(() => sessionStorage.setItem('via', '1'))
      }
      const table = yourTurn()
      await page.evaluate(table => {
        localStorage.setItem(
          'roomsleave',
          JSON.stringify([{ key: 'dev', who: ['One'], at: 1, over: true }])
        )
        localStorage.setItem(
          'react-sololeave',
          JSON.stringify({ table, wants: null })
        )
      }, table)
      await page.goto(soloURL)
      const lines = page.getByRole('button', { name: 'Menu' })
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await expect(lines).toBeVisible()
      if (old === 'via entry')
        await page.evaluate(() => history.replaceState({ via: 1 }, ''))
      if (old === 'orphan corner') {
        await page.evaluate(() =>
          history.replaceState({ via: 1, covered: true }, '')
        )
        await page.reload()
      } else await lines.click()
      await menu.getByRole('button', { name: 'Leave', exact: true }).click()
      await expect(page).toHaveURL(titleURL)
      await expect(
        page.getByRole('button', { name: 'Single Player' })
      ).toBeVisible()
      // The actual previous sealed paper is still reachable, but never by Leave.
      await page.goBack()
      await expect(page).toHaveURL(soloURL)
      await expect(menu).toHaveCount(0)
      expect(await kept(page)).toEqual(table)
      await page.goBack()
      await expect(page).toHaveURL(sealedURL)
      await expect(
        page.getByRole('button', { name: 'Play again' })
      ).toBeVisible()
      await page.goForward()
      await expect(page).toHaveURL(soloURL)
      await expect(menu).toHaveCount(0)
      await page.goForward()
      await expect(page).toHaveURL(titleURL)
    }
  )
}

test(
  'leave.goes-to-title: a browser without history entries opens the title safely',
  { tag: '@finger' },
  async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'navigation', { value: undefined })
    })
    await page.goto(titleURL)
    const start = page.getByRole('button', { name: 'Single Player' })
    await start.click()
    const lines = page.getByRole('button', { name: 'Menu' })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await lines.click()
    await menu.getByRole('button', { name: 'Close' }).click()
    await expect(menu).toHaveCount(0)
    await lines.click()
    await menu.getByRole('button', { name: 'Leave', exact: true }).click()
    await expect(start).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(soloURL)
    await expect(menu).toHaveCount(0)
  }
)

test(
  'leave.goes-to-title: returning keeps the title entry and selected language',
  { tag: '@finger' },
  async ({ baseURL }, info) => {
    const browser = await chromium.launch({
      ignoreDefaultArgs: ['--disable-back-forward-cache']
    })
    const context = await browser.newContext({ baseURL, locale: 'en-US' })
    const page = await context.newPage()
    try {
      await page.addInitScript(() =>
        addEventListener('pageshow', e => {
          document.documentElement.dataset.restored = String(e.persisted)
        })
      )
      await page.goto('/?lang=en')
      await page.getByRole('radio', { name: '한국어' }).click()
      const start = page.getByRole('button', { name: '혼자 하기' })
      const original = await page.evaluate(
        () => window.navigation.currentEntry!.key
      )
      await start.focus()
      await start.press('Enter')
      await page.getByRole('button', { name: '메뉴' }).click()
      await page.getByRole('button', { name: '나가기', exact: true }).click()
      await expect(page).toHaveURL('/?lang=ko')
      await expect(start).toBeVisible()
      await expect(page.getByRole('radio', { name: '한국어' })).toBeChecked()
      expect(
        await page.evaluate(() => window.navigation.currentEntry!.key)
      ).toBe(original)
      const restored = await page.locator('html').getAttribute('data-restored')
      await info.attach('title restored', { body: String(restored) })
      if (restored === 'true') await expect(start).toBeFocused()
    } finally {
      await browser.close()
    }
  }
)

for (const returning of [false, true]) {
  test(
    `leave.goes-to-title: direct room door has Leave (${returning ? 'returning' : 'newcomer'})`,
    { tag: BROWSERS },
    async ({ page, baseURL }) => {
      const view = moments.find(
        m =>
          m.name ===
          (returning
            ? 'The same link, and Dad was here before but isn’t now'
            : 'A link before you sit down')
      )!.view
      const asked: string[] = []
      await page.routeWebSocket(/\/ws\//, ws => {
        ws.onMessage(text => {
          const { t } = JSON.parse(String(text)) as { t: string }
          if (t === 'hi') ws.send('{"hi":1}')
          else asked.push(t)
        })
        ws.send(JSON.stringify(view))
      })
      await page.route('http://invitation.test/', route =>
        route.fulfill({
          contentType: 'text/html',
          body: `<a href="${baseURL}/t/dev?lang=en">Invitation</a>`
        })
      )
      await page.goto('http://invitation.test/')
      const invite = page.getByRole('link', { name: 'Invitation' })
      await invite.click()
      const door = returning
        ? page.getByText('Are you Dad?', { exact: true })
        : page.getByRole('textbox', { name: 'Your name' })
      await expect(door).toBeVisible()
      await page.goBack()
      await expect(invite).toBeVisible()
      await page.goForward()
      await expect(door).toBeVisible()
      await page.getByRole('button', { name: 'Menu' }).click()
      await page
        .getByRole('dialog', { name: 'Menu' })
        .getByRole('button', { name: 'Leave', exact: true })
        .click()
      await expect(page).toHaveURL('/?lang=en')
      expect(asked).not.toContain('leave')
      expect(asked).not.toContain('sit')
    }
  )
}

test(
  'leave.goes-to-title: a restored orphan corner without history entries stays safe',
  { tag: '@finger' },
  async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'navigation', { value: undefined })
    )
    await sealedRoom(page)
    await page.goto(titleURL)
    await page.getByRole('button', { name: 'Single Player' }).click()
    const menu = page.getByRole('dialog', { name: 'Menu' })
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(menu).toBeVisible()
    await page.goBack()
    await expect(menu).toHaveCount(0)
    // Replace the actual uncovered document behind the forward corner.
    await page.evaluate(url => location.replace(url), sealedURL)
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible()
    await page.goForward()
    await expect(page).toHaveURL(soloURL)
    await expect(menu).toBeVisible()
    await menu.getByRole('button', { name: 'Leave', exact: true }).click()
    await expect(
      page.getByRole('button', { name: 'Single Player' })
    ).toBeVisible()
    await expect(page).toHaveURL(titleURL)
  }
)
