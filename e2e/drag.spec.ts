// A rough hand: drags chips every which way and checks after each one that nothing hangs in the air, nothing's hidden, no outline is
// left behind, no chip appeared or went, and the place in front of you hasn't moved.
// It's always your turn at this table (dev/scene.ts). Longer, or another order: N=60 SEED=3 npx playwright test drag
import { expect, test } from '@playwright/test'
import { sit } from '../dev/scene.ts'
import { FOLD, MAIN } from './buttons.ts'

const N = Number(process.env.N ?? 6)
const FULL_SLOT = '.slot:not([style*="--n0:0"])'
const SEEDS = (process.env.SEED ?? '1,2').split(',').map(Number)

for (const SEED of SEEDS)
  test(
    `chips dragged every which way, seed ${SEED}`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, viewport }, info) => {
      const { width } = viewport!
      test.setTimeout(60_000 + N * 25_000)
      let seed = SEED
      const rnd = (n: number) => {
        seed = (seed * 16807) % 2147483647
        return seed % n
      }
      const errors: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      page.on(
        'console',
        m => m.type() === 'error' && errors.push(m.text().slice(0, 160))
      )
      await page.routeWebSocket(/\/ws\//, ws => {
        const hear = sit(text => ws.send(text))
        ws.onMessage(said => hear(String(said)))
      })
      await page.goto('/t/dev')
      await page.waitForTimeout(1800)

      const look = () =>
        page.evaluate(
          ([main, fold]) => {
            const all = (s: string) => [
              ...document.querySelectorAll<HTMLElement>(s)
            ]
            const left = (s: string) =>
              Math.round(
                document.querySelector(s)?.getBoundingClientRect().left ?? 0
              )
            const worth: Record<string, number> = { k: 50, r: 10, w: 1 }
            return {
              air: all('.hold').length,
              hidden: all('.me g.c').filter(
                e => e.style.visibility === 'hidden'
              ).length,
              aim: all('[data-aim]').length,
              soon: all('.soon').length,
              drag: document.documentElement.dataset.drag ?? '',
              turn: !!document.querySelector(fold),
              go:
                all(`${main} .button-label`)[0]?.innerText.replace(
                  /\s+/g,
                  ' '
                ) ?? '',
              own: Number(all('.purse .n')[0]?.innerText ?? 0),
              fore: all('.fore button .c').reduce(
                (n, c) => n + (worth[c.dataset.c!] ?? 0),
                0
              ),
              brief: all('.brief').length,
              spot: left('.me .spot'),
              plate: left('.me .say')
            }
          },
          [MAIN, FOLD]
        )
      const box = async (s: string) => {
        const l = page.locator(s)
        const n = await l.count()
        return n ? l.nth(rnd(n)).boundingBox() : null
      }
      const mid = (
        r: { x: number; y: number; width: number; height: number } | null
      ) => r && ([r.x + r.width / 2, r.y + r.height / 2] as [number, number])
      type Spot = [number, number] | null
      const to: Record<string, null | (() => Spot | Promise<Spot>)> = {
        staging: async () => mid(await box('.me .spot')) ?? [520, 480],
        'the cloth': () => [300 + rnd(100), 470],
        pile: async () => mid(await box('.pot .heap')),
        'a person': async () => mid(await box('.rival .own')),
        home: async () => mid(await box('.purse')),
        cards: async () => mid(await box('.me .pub')),
        buttons: async () => mid(await box('.bar button')),
        'off the page': () => [width + 60, 300],
        menu: () => [width - 35, 35],
        'just a little': null
      }
      // Until it's your turn: pick two cards if that's what is asked, or press the button.
      const myTurn = async () => {
        for (let i = 0; i < 60; i++) {
          if ((await look()).turn) return
          const button =
            (await page.locator(MAIN).count()) &&
            !(await page.locator('.bar.wait').count())
          if (button && i % 4 === 3) await page.keyboard.press('Space')
          const fan = page.locator('.fan button')
          if ((await fan.count()) > 2)
            for (let k = 0; k < 2; k++) {
              await fan
                .first()
                .click({ force: true, timeout: 800 })
                .catch(() => {})
              await page.waitForTimeout(250)
            }
          await page.waitForTimeout(250)
        }
      }

      const steps: string[] = []
      for (let i = 0; i < N; i++) {
        await myTurn()
        const was = await look()
        const staged = !!was.fore && rnd(3) === 0
        const from = staged ? '.fore button' : FULL_SLOT
        const r = await box(from)
        if (!r) {
          await page.waitForTimeout(300)
          continue
        }
        const names = Object.keys(to)
        const name = names[rnd(names.length)]
        const fast = rnd(2) > 0
        const at: Spot = [
          r.x + r.width / 2,
          staged ? r.y + r.height / 2 : r.y + r.width * (0.1 + 0.08 * rnd(8))
        ]
        await page.mouse.move(at[0] - 6, at[1] - 2)
        await page.mouse.move(...at)
        if (rnd(3) === 0) {
          await page.mouse.click(...at)
          await page.waitForTimeout(60)
        }
        await page.mouse.down()
        const goal: Spot = to[name] ? await to[name]() : [at[0] + 9, at[1] - 6]
        if (!goal) {
          await page.mouse.up()
          continue
        }
        const far = Math.hypot(goal[0] - at[0], goal[1] - at[1])
        if (to[name] && far < 10) goal[0] += 40 // a few pixels aren't a drag
        await page.mouse.move(...goal, { steps: fast ? 2 : 12 })
        if (!fast) await page.waitForTimeout(120)
        const during = await look()
        await page.mouse.up()
        if (name === 'off the page')
          await page.mouse.move(520, 400, { steps: 3 })
        await page.waitForTimeout(350)
        await expect(page.locator('[data-fly], .hold')).toHaveCount(0)
        await page.waitForTimeout(80)
        const now = await look()
        const what = `${i} ${staged ? 'staged' : 'stack'} → ${name}${fast ? ' (fast)' : ''}`
        steps.push(
          `${what} | ${was.turn ? 'my turn' : 'not my turn'} "${was.go}" → "${now.go}" | own ${was.own}→${now.own} staged ${was.fore}→${now.fore} | carried ${during.air}`
        )
        const stayed = was.turn && now.turn
        const wrong = [
          now.hidden && `${now.hidden} chips hidden`,
          now.aim && !now.air && `${now.aim} outlines left`,
          now.soon && 'incoming outline left',
          now.brief && 'an empty mat left',
          stayed &&
            (now.spot !== was.spot || now.plate !== was.plate) &&
            `staging moved ${was.plate},${was.spot} → ${now.plate},${now.spot}`,
          stayed &&
            now.go &&
            name !== 'pile' &&
            now.own + now.fore !== was.own + was.fore &&
            `chips ${was.own}+${was.fore} → ${now.own}+${now.fore}`,
          now.drag && 'still thinks it drags',
          errors[0],
          !during.air &&
            name !== 'just a little' &&
            was.turn &&
            'did not pick up'
        ].filter(Boolean)
        if (wrong.length)
          await info.attach('drags so far', {
            body: steps.join('\n'),
            contentType: 'text/plain'
          })
        expect(wrong, steps.slice(-3).join('\n')).toEqual([])
      }
      expect(steps.length).toBeGreaterThan(0)
    }
  )

// Chip arrival and the browser's timer callbacks run on different clocks.
// A late timer must not leave the stacks' number behind after the chips land.
for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(
    `number.counts-its-place: returning chips update the number when they land (${reducedMotion})`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, viewport }) => {
      await page.emulateMedia({ reducedMotion })
      const sent: string[] = []
      await page.routeWebSocket(/\/ws\//, ws => {
        const hear = sit(text => ws.send(text))
        ws.onMessage(raw => {
          const text = String(raw)
          const { t } = JSON.parse(text) as { t: string }
          sent.push(t)
          hear(text)
        })
      })
      await page.goto('/t/dev')
      const number = page.locator('.purse .n')
      await expect(number).toHaveText('290')
      await page.locator(FOLD).waitFor()
      const box = (await page.locator('.slot[data-col=k0]').boundingBox())!
      const x = box.x + box.width / 2
      const y = box.y + box.width * 0.26
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(viewport!.width - 35, 35, { steps: 2 })
      await expect(page.locator('.hold')).toHaveCount(1)
      const carried = Number(await page.locator('.hold .tag').innerText())
      expect(carried).toBeGreaterThan(0)
      expect(Number(await number.innerText())).toBe(290 - carried)

      // Hold flight animations at their start, and delay ordinary page timers.
      // Finish the flights ourselves so the assertion never waits on a timer.
      const target =
        reducedMotion === 'reduce' ? '.purse .stock g.c' : '[data-fly]'
      await page.evaluate(target => {
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const animate = Element.prototype.animate
        Element.prototype.animate = function (frames, options) {
          const animation = animate.call(this, frames, options)
          if (this.matches(target)) animation.pause()
          return animation
        }
        const timeout = window.setTimeout.bind(window)
        Object.defineProperty(window, 'setTimeout', {
          value: (fn: TimerHandler, ms?: number, ...args: unknown[]) =>
            timeout(
              fn,
              ms != null && ms >= 200 && ms <= 1000 ? ms + 10_000 : ms,
              ...args
            )
        })
      }, target)
      await page.mouse.up()
      await expect
        .poll(() =>
          page
            .locator(target)
            .evaluateAll(
              elements =>
                elements
                  .flatMap(e => e.getAnimations())
                  .filter(a => a.playState === 'paused').length
            )
        )
        .toBeGreaterThan(0)
      expect(Number(await number.innerText())).toBe(290 - carried)
      const arrived = await page.evaluate(async target => {
        const flights = [...document.querySelectorAll(target)]
          .flatMap(e => e.getAnimations())
          .filter(a => a.playState === 'paused')
        const first = flights.shift()!
        first.finish()
        await first.finished.catch(() => {})
        const afterFirst = Number(
          document.querySelector('.purse .n')?.textContent
        )
        for (const flight of flights) flight.finish()
        await Promise.all(
          flights.map(flight => flight.finished.catch(() => {}))
        )
        return {
          afterFirst,
          flying: document.querySelectorAll('[data-fly]').length,
          number: Number(document.querySelector('.purse .n')?.textContent),
          worth: [
            ...document.querySelectorAll<HTMLElement>('.purse .stock g.c')
          ].reduce(
            (sum, chip) => sum + ({ k: 50, r: 10, w: 1 }[chip.dataset.c!] ?? 0),
            0
          )
        }
      }, target)
      expect(arrived).toEqual({
        afterFirst: 290 - carried + 50,
        flying: 0,
        number: 290,
        worth: 290
      })
      expect(sent.every(t => t === 'hold' || t === 'hi' || t === 'look')).toBe(
        true
      )
    }
  )
