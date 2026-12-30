// Follows every chip and card through real hands, frame by frame (follow.ts), while somebody drags, taps and presses. It plays on the
// parts page, with a mouse and with a finger. Longer, or another order: N=60 SEED=3 npx playwright test things
import { expect, test, type Page } from '@playwright/test'
import { follow } from './follow.ts'
import { partsPort } from '../test/ports.ts'
import { button, FOLD, MAIN } from './buttons.ts'

const N = Number(process.env.N ?? 12)
const SEEDS = (process.env.SEED ?? '1').split(',').map(Number)
const PARTS_PAGE = `http://localhost:${partsPort}/part?quick`
const FINGER = 54 // what a finger carries is above it, so the finger has to be that much lower

type Point = [x: number, y: number]
interface Hand {
  down(at: Point): Promise<void>
  move(to: Point, steps?: number): Promise<void>
  up(): Promise<void>
}

const random = (seed: number) => (n: number) => {
  seed = (seed * 16807) % 2147483647
  return seed % n
}

function mouse(page: Page): Hand {
  return {
    async down([x, y]) {
      await page.mouse.move(x - 5, y - 2)
      await page.mouse.move(x, y)
      await page.waitForTimeout(60)
      await page.mouse.down()
    },
    move: ([x, y], steps = 8) => page.mouse.move(x, y, { steps }),
    up: () => page.mouse.up()
  }
}

// Playwright's own touchscreen can only tap.
async function finger(page: Page): Promise<Hand> {
  const chromium = await page.context().newCDPSession(page)
  let at: Point = [0, 0]
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd') =>
    chromium.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: at[0], y: at[1] }]
    })
  return {
    async down(point) {
      at = point
      await touch('touchStart')
    },
    async move([x, y], steps = 8) {
      const [fromX, fromY] = at
      for (let i = 1; i <= steps; i++) {
        const part = i / steps
        at = [fromX + (x - fromX) * part, fromY + (y - fromY) * part]
        await touch('touchMove')
        await page.waitForTimeout(8)
      }
    },
    async up() {
      await touch('touchEnd')
    }
  }
}

// The client as the dev server hands it out, with two changes: it tells the follower what it draws, and it doesn't pause between moves.
async function openQuick(page: Page, seed: number) {
  await page.addInitScript(seed => {
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  }, seed)
  await page.route('**/src/client.ts', async route => {
    const response = await route.fetch()
    let body = await response.text()
    const change = (old: RegExp, now: string) => {
      if (!old.test(body)) throw new Error(`${old} isn't in the client now`)
      body = body.replace(old, now)
    }
    change(/function draw\(\) \{/, '$& window.table = S;')
    change(
      /check: 750,\s*fold: 900,\s*call: 1050,\s*bet: 1150,\s*raise: 1300/,
      'check: 300, fold: 300, call: 420, bet: 420, raise: 420'
    )
    change(/did\.allin \? 1700/, 'did.allin ? 500')
    change(/showdown \? 2200 : 700/, 'showdown ? 600 : 300')
    await route.fulfill({ response, body })
  })
  await page.goto(PARTS_PAGE)
  await page.waitForSelector('.me .purse')
  await page.evaluate(follow)
}

const look = (page: Page) =>
  page.evaluate(
    ([main, fold]) => {
      const has = (selector: string) => !!document.querySelector(selector)
      const button = document.querySelector<HTMLElement>(main)
      const text = button?.innerText.replace(/\s+/g, ' ') ?? ''
      return {
        choosing: has('.choosing .fan'),
        myTurn: has(fold),
        mayPress: has('.bar:not(.wait)'),
        over: text === 'Start over',
        outlines: has('[data-aim]'),
        button: text
      }
    },
    [MAIN, FOLD]
  )

for (const seed of SEEDS)
  test(
    `every chip and card is in one place and never jumps, seed ${seed}`,
    { tag: ['@laptop', '@firefox', '@finger'] },
    async ({ page, isMobile, viewport }) => {
      const { width, height } = viewport!
      test.setTimeout(60_000 + N * 5_000)
      const errors: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      const pick = random(seed)
      const oneIn = (n: number) => pick(n) === 0
      const hand = isMobile ? await finger(page) : mouse(page)
      const lower = isMobile ? FINGER : 0
      await openQuick(page, seed * 7919 + 11)

      const pause = (ms: number) => page.waitForTimeout(ms)
      const middle = async (selector: string): Promise<Point | null> => {
        const all = page.locator(selector)
        const n = await all.count()
        if (!n) return null
        const box = await all
          .nth(pick(n))
          .boundingBox({ timeout: 1200 })
          .catch(() => null) // it was drawn anew just now
        return box && [box.x + box.width / 2, box.y + box.height / 2]
      }
      const act = (name: string, doIt: () => Promise<void>) =>
        test.step(name, async () => {
          await page.evaluate(name => window.follower.begin(name), name)
          await doIt()
        })
      const tap = async (at: Point) => {
        await hand.down(at)
        await hand.up()
      }
      const drag = async (from: Point, to: Point, steps?: number) => {
        await hand.down(from)
        await hand.move(to, steps)
        await pause(60)
        await hand.up()
      }
      const press = () => page.keyboard.press('Space')

      // The way each chip took, from where it lay to where it lies now, such as mine>hand>air>mine. It's the same on a slow machine.
      const expectWays = async (from: string, may: string, others: string) => {
        await pause(420)
        await expect(page.locator('[data-fly]')).toHaveCount(0)
        await pause(60)
        const refused = await page.locator('.why').count()
        const back = refused ? `|${from}>hand(>air)*>${from}` : ''
        const ways = await page.evaluate(() => window.follower.ways())
        for (const way of ways)
          expect(way.join('>')).toMatch(
            new RegExp(way[0] === from ? `^(${may}${back})$` : `^(${others})$`)
          )
      }
      const NOT_BACK_TO_ME = '(?!mine).*'
      const NOT_FROM_THE_FRONT = '(?!front).*'

      async function chooseTwo() {
        await pause(700)
        const now = await look(page)
        if (!now.choosing) return
        if (now.button.includes('Show')) {
          await act('show two', press)
          await pause(900)
          return
        }
        const card = await middle('.fan button.card')
        const gap = await middle('.pub .gap')
        if (!card || !gap) return
        if (oneIn(2)) await act('a card tapped', () => tap(card))
        else await act('a card dragged to its place', () => drag(card, gap, 10))
        await pause(350)
        const chosen = oneIn(3) && (await middle('.pub .sel button'))
        if (!chosen) return
        const [x, y] = chosen
        await act('a card dragged back', () => drag(chosen, [x, y + 190]))
        await pause(400)
      }

      async function dealIfAsked() {
        const now = await look(page)
        if (/Deal|Next/.test(now.button) && now.mayPress) {
          const deck = await middle('button.deck')
          if (deck && oneIn(2)) {
            const [x, y] = deck
            const away: Point = [x - 120, y - 160]
            await act('the top card dragged off the deck', () =>
              drag(deck, away)
            )
            await pause(500)
          } else await act('deal', press)
        }
        await pause(250)
      }

      async function moveWhatIsInFront(front: Point) {
        if (oneIn(3)) {
          await act('one in front touched', () => tap(front))
          await expectWays('front', 'front>air>mine', NOT_BACK_TO_ME)
        } else if (oneIn(2)) {
          const [x, y] = (await middle('.pot .heap'))!
          await act('what’s in front dragged to the pile', () =>
            drag(front, [x, y + lower])
          )
          await expectWays(
            'front',
            'front>hand(>air)*(>(bet|heap))*(>air)*(>(bet|heap|theirs))*',
            NOT_BACK_TO_ME
          )
        } else {
          const [x, y] = (await middle('.purse'))!
          await act('what’s in front dragged home', () =>
            drag(front, [x, y + lower])
          )
          await expectWays('front', 'front>hand(>air)*>mine', NOT_BACK_TO_ME)
        }
      }

      async function takeFromStack([x, y]: Point) {
        const from: Point = [x, isMobile ? y : y - pick(20)]
        const goals = {
          'to the front': '.me .spot',
          'to the pile': '.pot .heap',
          'to a person': '.rival .own'
        }
        const names = [...Object.keys(goals), 'nowhere', 'tap', 'tap', 'hold']
        const name = names[pick(names.length)]
        if (name === 'tap') {
          await act('a stack tapped', () => tap(from))
          return
        }
        if (name === 'hold') {
          await act('a stack held', async () => {
            await hand.down(from)
            await pause(300 + pick(1200))
            await hand.up()
          })
          return
        }
        if (name === 'nowhere') {
          const cloth: Point = isMobile
            ? [width - 40, height - 68]
            : [20 + pick(60), 300]
          await act('a stack dragged nowhere', () => drag(from, cloth))
          await expectWays('mine', 'mine>hand(>air)*>mine', NOT_FROM_THE_FRONT)
          return
        }
        const goal = await middle(goals[name as keyof typeof goals])
        if (!goal) return
        await act(`a stack dragged ${name}`, () =>
          drag(from, [goal[0], goal[1] + lower])
        )
        if (name === 'to the front')
          await expectWays(
            'mine',
            'mine>hand(>air)*>(front|mine)',
            NOT_FROM_THE_FRONT
          )
        if (name === 'to the pile')
          await expectWays('front', '(?!.*mine).*', '.*')
      }

      async function myMove() {
        const front = await middle('.me .fore button')
        const stack = await middle('.slot:not([style*="--n0:0"])')
        if (front && oneIn(3)) await moveWhatIsInFront(front)
        else if (oneIn(8)) await act('the button', press)
        else if (stack) await takeFromStack(stack)
        await pause(oneIn(3) ? 60 : 650)
        // It can still be on its way back, but it doesn't stay in the air.
        await expect(page.locator('.hold')).toHaveCount(0)
      }

      let moves = 0
      while (moves < N) {
        const now = await look(page)
        if (now.choosing) await chooseTwo()
        else if (now.over) {
          await act('start over', () => button(page, 'Start over').click())
          await pause(900)
        } else if (now.myTurn) {
          await myMove()
          moves++
        } else await dealIfAsked()
        const followed = await page.evaluate(() => ({
          faults: window.follower.wrong(),
          cardJumps: window.follower.cardJumps()
        }))
        expect(
          followed.faults,
          JSON.stringify(followed.cardJumps, null, 2)
        ).toEqual([])
        expect(errors).toEqual([])
      }
    }
  )

// Moving the mouse a long way between frames is allowed; a chip slipping away from
// that mouse is still a jump, even though it has not left the player's hand.
test(
  'drag.is-the-thing: a chip follows a fast hand',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    await openQuick(page, 7920)
    const hand = mouse(page)
    const slot = await page
      .locator('.me .slot[data-col^=w]')
      .first()
      .boundingBox()
    const x = slot!.x + slot!.width / 2
    const y = slot!.y + slot!.height / 2
    await hand.down([x, y])
    await hand.move([x - 20, y - 20])
    await expect(page.locator('.hold g.c[data-id]').first()).toBeVisible()
    await page.waitForTimeout(250)
    await hand.move([20, 300], 1)
    await page.waitForTimeout(100)
    expect(await page.evaluate(() => window.follower.wrong())).toEqual([])

    await page.locator('.hold').evaluate(e => {
      e.style.transform = 'translate(1250px, 300px)'
    })
    await expect
      .poll(async () =>
        page.evaluate(() =>
          window.follower.wrong().some(f => f.includes('hand to hand'))
        )
      )
      .toBe(true)
    await hand.up()
  }
)
