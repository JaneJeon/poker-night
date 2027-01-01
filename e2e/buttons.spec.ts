// Where the buttons at the bottom stand, at every moment that has some.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { button } from './buttons.ts'
import { moments, type Moment } from './moments.ts'
import { open } from './table.ts'

const named = (name: string) => moments.find(m => m.name === name)!
const turn = named('Your turn, 4 to call')
const turnView = turn.view as { options: object }
const MOMENTS: Moment[] = [
  turn,
  named('The last round, 28 to call'),
  named('6 to call and 3 whites'),
  named('The end, cards compared'),
  named('Two of your four are picked'),
  named('Chips are laid out in front of you'),
  named('Two of four there, you have the deck'),
  {
    ...turn,
    name: 'Somebody with a long name is away',
    view: {
      ...turnView,
      options: null,
      skipIn: { mom: 0 },
      players: (turn.view as { players: { id: string }[] }).players.map(p =>
        p.id === 'mom' ? { ...p, name: '할아버지할머니할아버지할머니' } : p
      )
    }
  }
]

/** Every button there is: its side, where its face begins and ends, the edge round it, and how far its words are from the middle of its face. */
const measure = (page: Page) =>
  page.locator('.bar button').evaluateAll(buttons =>
    buttons.map(button => {
      const face = button.getBoundingClientRect()
      const words = document.createRange()
      words.selectNodeContents(button)
      const box = words.getBoundingClientRect()
      const middle = (r: DOMRect) => (r.left + r.right) / 2
      const style = getComputedStyle(button)
      return {
        edge: ['top', 'right', 'bottom', 'left'].map(
          side =>
            style.getPropertyValue(`border-${side}-width`) +
            style.getPropertyValue(`border-${side}-color`)
        ),
        side: (button.parentElement as HTMLElement).dataset.side!,
        edges: [face.left, face.right, face.top, face.bottom].map(Math.round),
        aside: Math.abs(middle(box) - middle(face)),
        out: Math.max(face.left - box.left, box.right - face.right)
      }
    })
  )

test(
  'button.keeps-its-place: every button stands in its own place, whatever it says and whichever others are there',
  { tag: ['@phone', '@laptop', '@finger'] },
  async ({ browser, contextOptions, baseURL, isMobile }) => {
    test.setTimeout(120_000)
    const places: Record<string, number[]> = {}
    for (const lang of ['en', 'ko'])
      for (const moment of MOMENTS) {
        const context = await browser.newContext({ ...contextOptions, baseURL })
        const page = await context.newPage()
        await open(page, moment, lang)
        const all = await measure(page)
        expect(all.length, moment.name).toBeGreaterThan(0)
        for (const { side, edge, edges, aside, out } of all) {
          const what = `${moment.name}, ${lang}, ${side}`
          places[side] ??= edges
          expect(edges, what).toEqual(places[side])
          expect(new Set(edge).size, `${what}: the same edge all round`).toBe(1)
          expect(aside, what).toBeLessThanOrEqual(0.6)
          expect(out, what).toBeLessThan(0)
        }
        await context.close()
      }
    expect(Object.keys(places).sort()).toEqual([
      'left',
      'middle',
      'right',
      'whole'
    ])
    if (!isMobile) return
    // On a phone they end where the cards and chips above them begin and end.
    const width = 402
    const line = 14
    expect(places.left[0]).toBe(line)
    expect(places.right[1]).toBe(width - line)
    expect(places.whole.slice(0, 2)).toEqual([line, width - line])
  }
)

test(
  'lost.go-on-without: it takes two taps, and a quick double tap is one',
  { tag: ['@laptop', '@finger'] },
  async ({ page }) => {
    const away = MOMENTS.at(-1)!
    const asked: string[] = []
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(text => {
        const { t } = JSON.parse(String(text)) as { t: string }
        if (t === 'hi') ws.send('{"hi":1}')
        else asked.push(t)
      })
      ws.send(JSON.stringify(away.view))
    })
    await page.goto('/t/dev?lang=en')
    const first = button(page, /^Go on without/)
    await expect(first).toBeEnabled()
    await first.dblclick()
    const second = button(page, /^Tap again/)
    await expect(second).toBeEnabled()
    expect(asked).toEqual([])
    await second.click()
    await expect.poll(() => asked).toEqual(['skip'])
  }
)

for (const lang of ['en', 'ko']) {
  test(
    `the main action keeps its cream face and even navy edge in ${lang}`,
    { tag: ['@phone', '@laptop'] },
    async ({ page }) => {
      const en = lang === 'en'
      await page.goto('/?lang=' + lang)
      await primary(
        page.getByRole('button', { name: en ? 'New Room' : '방 만들기' })
      )
      await page.goto('/solo?lang=' + lang)
      await primary(
        page
          .locator('.buttons')
          .getByRole('button', { name: en ? 'Deal' : '카드 돌리기' })
      )
      if (en) {
        await open(page, named('A new room before you sit down'), lang)
        await primary(page.getByRole('button', { name: 'Sit down' }))
      } else {
        await open(page, named('Round 2, your turn, nobody has bet'), lang)
        await primary(button(page, '체크'))
      }
    }
  )
}

async function primary(action: Locator) {
  await expect(action).toBeEnabled()
  await expect(action).toHaveCSS('background-color', 'rgb(235, 232, 220)')
  for (const side of ['top', 'right', 'bottom', 'left'])
    await expect(action).toHaveCSS(
      'border-' + side,
      '2px solid rgb(37, 52, 124)'
    )
}

test(
  'press.down-at-once-and-until-done: keyboard focus stays outside the edge of a pending call',
  { tag: '@laptop' },
  async ({ page }) => {
    await open(page, turn, 'en')
    const call = button(page, 'Call 4')
    await primary(call)
    await page.keyboard.press('Tab')
    await call.focus()
    await expect(call).toHaveAttribute('data-focus-visible')
    await expect(call).toHaveCSS('outline-style', 'solid')
    await expect(call).toHaveCSS('outline-offset', '0px')
    await page.keyboard.down('Space')
    await expect(call).toHaveAttribute('data-pressed')
    await expect(call).toHaveCSS('box-shadow', /inset/)
    await page.keyboard.up('Space')
    await expect(call).toHaveAttribute('data-pending')
    await expect(call).toHaveCSS('outline-offset', '0px')
    await expect(call).toHaveCSS('box-shadow', /inset/)
  }
)

test(
  'the selected language keeps a visible focus ring on the dark case and the light sheet',
  { tag: '@laptop' },
  async ({ page }) => {
    const selected = page.getByRole('radio', { checked: true })
    await page.goto('/?lang=ko')
    await page.keyboard.press('Tab')
    await selected.focus()
    await expect(selected).toHaveAttribute('data-focus-visible')
    await expect(selected).toHaveCSS('outline-style', 'solid')
    await expect(selected).toHaveCSS('outline-color', 'rgb(255, 255, 255)')

    await open(page, turn, 'en')
    await page.getByRole('button', { name: 'Menu' }).press('Enter')
    await expect(page.getByRole('dialog')).toBeFocused()
    await selected.focus()
    await expect(selected).toHaveAttribute('data-focus-visible')
    await expect(selected).toHaveCSS('outline-style', 'solid')
    await expect(selected).toHaveCSS('outline-color', 'rgb(23, 24, 28)')
  }
)

test(
  'button.ready: an enabled Deal has its full color on the first frame',
  { tag: ['@phone', '@laptop'] },
  async ({ page }) => {
    await page.addInitScript(() => {
      const observer = new MutationObserver(records => {
        for (const { target } of records) {
          if (
            !(target instanceof HTMLButtonElement) ||
            !target.closest('.buttons') ||
            target.disabled
          )
            continue
          observer.disconnect()
          target.dataset.firstOpacity = getComputedStyle(target).opacity
        }
      })
      observer.observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled']
      })
    })
    await page.goto('/solo?lang=en')
    const deal = page.getByRole('button', { name: /Deal/ })
    await expect(deal).toBeEnabled()
    await expect(deal).toHaveAttribute('data-first-opacity', '1')
  }
)
