import { expect, type Page } from '@playwright/test'
import { pressNewRoom, test } from './room-creation.ts'
import { button } from './buttons.ts'

interface CardTurnWatch {
  news: { ready: number; oldSides: number }[]
  frames: { id: string; copies: number; shown: boolean }[][]
  finished: boolean
}
declare global {
  interface Window {
    cardTurnWatch?: CardTurnWatch
  }
}

async function sit(page: Page, name: string) {
  await page.getByRole('textbox').fill(name)
  await page.getByRole('button', { name: /^(Sit down|들어가기)$/ }).click()
  await expect(page.locator('.me .purse')).toBeVisible()
}

async function chooseTwo(page: Page) {
  await expect(page.locator('.me .fan button')).toHaveCount(4)
  await expect
    .poll(() =>
      page
        .locator('.me .fan button')
        .evaluateAll(cards =>
          cards.every(card => Number(getComputedStyle(card).opacity) === 1)
        )
    )
    .toBe(true)
  // The last face can be opaque while the deal is still finishing.
  await expect(page.locator('#app')).toHaveAttribute('data-grip-ready', 'true')
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await expect(page.locator('.me .pub .sel')).toHaveCount(2)
  await expect(button(page, 'Show these two')).toBeEnabled()
}

test(
  'pick.show-moves-nothing: cards stay visible while somebody else chooses',
  { tag: ['@laptop', '@firefox'] },
  async ({ page, browser, baseURL }) => {
    test.setTimeout(60_000)
    const others = await Promise.all(
      [0, 1].map(() => browser.newContext({ baseURL, locale: 'en-US' }))
    )
    const [peer, third] = await Promise.all(others.map(c => c.newPage()))
    let release: (() => void) | undefined
    let queueChoices = false
    let firstChoice: string | undefined
    // Both choices really reach the room, in order. Deliver their views to the
    // owner together so a slow test machine cannot miss the middle of the turn.
    await peer.routeWebSocket(/\/ws\//, route => {
      const server = route.connectToServer()
      route.onMessage(raw => {
        if (
          typeof raw === 'string' &&
          (JSON.parse(raw) as { t?: string }).t === 'pick'
        ) {
          release = () => server.send(raw)
          return
        }
        server.send(raw)
      })
    })
    await page.routeWebSocket(/\/ws\//, route => {
      const server = route.connectToServer()
      server.onMessage(raw => {
        if (queueChoices && typeof raw === 'string') {
          const view = JSON.parse(raw) as {
            hand?: { seats: { ready: boolean }[] }
          }
          const ready = view.hand?.seats.filter(s => s.ready).length
          if (ready === 1) {
            if (!firstChoice) {
              firstChoice = raw
              release!()
            }
            return
          }
          if (ready === 2 && firstChoice) {
            queueChoices = false
            route.send(firstChoice)
          }
        }
        route.send(raw)
      })
    })
    await page.addInitScript(() => {
      const Socket = window.WebSocket
      window.WebSocket = class extends Socket {
        constructor(url: string | URL, protocols?: string | string[]) {
          super(url, protocols)
          this.addEventListener('message', event => {
            if (typeof event.data !== 'string' || !window.cardTurnWatch) return
            const view = JSON.parse(event.data) as {
              hand?: { seats: { ready: boolean }[] }
            }
            if (!view.hand) return
            window.cardTurnWatch.news.push({
              ready: view.hand.seats.filter(s => s.ready).length,
              oldSides: document.querySelectorAll('.me .sec .card.old').length
            })
          })
        }
      }
    })
    try {
      await page.goto('/')
      await pressNewRoom(page)
      await sit(page, 'First')
      for (const [other, name] of [
        [peer, 'Second'],
        [third, 'Third']
      ] as const) {
        await other.goto(page.url())
        await sit(other, name)
      }
      await expect(page.getByRole('heading', { name: 'Second' })).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Third' })).toBeVisible()
      await button(page, 'Deal').click()
      await chooseTwo(page)
      await chooseTwo(peer)
      await peer.keyboard.press('Space')
      await expect.poll(() => !!release).toBe(true)

      // The owner's animation is what this test observes. Keep it foregrounded.
      await page.bringToFront()
      await page.evaluate(() => {
        const ids = [
          ...document.querySelectorAll<HTMLElement>(
            '.me .cards li[data-k^="c"]'
          )
        ].map(card => card.dataset.k!)
        const watch: CardTurnWatch = { news: [], frames: [], finished: false }
        window.cardTurnWatch = watch
        function hidden(e: Element | null): boolean {
          if (!e || e.id === 'app') return false
          const style = getComputedStyle(e)
          return (
            Number(style.opacity) === 0 ||
            style.visibility === 'hidden' ||
            hidden(e.parentElement)
          )
        }
        let end: number | null = null
        requestAnimationFrame(function frame(now) {
          watch.frames.push(
            ids.map(id => {
              const cards = [
                ...document.querySelectorAll(`.me .cards li[data-k="${id}"]`)
              ]
              return {
                id,
                copies: cards.length,
                shown: cards.some(card =>
                  [...card.children].some(
                    side => side.matches('.card') && !hidden(side)
                  )
                )
              }
            })
          )
          if (end === null && watch.news.some(news => news.ready === 2))
            end = now + 700
          if (end === null || now < end) requestAnimationFrame(frame)
          else watch.finished = true
        })
      })
      queueChoices = true
      await page.keyboard.press('Space')
      // The message really did reach the owner while both cards were turning.
      await expect
        .poll(() =>
          page.evaluate(() =>
            window.cardTurnWatch!.news.some(
              news => news.ready === 2 && news.oldSides === 2
            )
          )
        )
        .toBe(true)
      await expect(page.locator('.me .sec .card.old')).toHaveCount(0)
      await expect(page.locator('.me .sec li')).toHaveCount(2)
      await expect(page.locator('.me .pub li')).toHaveCount(2)
      await page.waitForFunction(() => window.cardTurnWatch!.finished)
      const frames = await page.evaluate(() => window.cardTurnWatch!.frames)
      expect(frames[0]).toHaveLength(4)
      expect(frames.length).toBeGreaterThan(2)
      expect(
        frames.flat().filter(card => card.copies !== 1 || !card.shown)
      ).toEqual([])
    } finally {
      await Promise.all(others.map(c => c.close()))
    }
  }
)
