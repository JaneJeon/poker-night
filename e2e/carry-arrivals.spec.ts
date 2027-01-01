import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { expect, test, type Page } from '@playwright/test'
import * as E from '../src/engine.ts'
import { middle } from './hand.ts'

const normalMix = [4, 8, 20]
type Holding = { name: string; has: number[]; chips: number }

async function sit(page: Page, name: string) {
  await page.getByRole('textbox').fill(name)
  await page.getByRole('button', { name: /^(Sit down|들어가기)$/ }).click()
  await expect(page.locator('.purse .n')).toHaveText('300')
}

const rival = (page: Page, name: string) =>
  page.locator('.rival').filter({ hasText: name }).locator('.own')

async function holdBlack(page: Page, to: { x: number; y: number }) {
  await page.bringToFront()
  await page.locator('.bar:not(.wait)').waitFor({ state: 'attached' })
  const slot = page.locator('.slot[data-col=k0]')
  await slot.evaluate(async e => {
    await Promise.all(
      e.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {}))
    )
  })
  const at = await slot.evaluate(e => {
    const chip = e.querySelectorAll('g.c')
    const box = chip[chip.length - 1].getBoundingClientRect()
    const x = box.x + box.width / 2
    for (let y = box.top + 1; y < box.bottom; y++) {
      if (document.elementFromPoint(x, y)?.closest('.slot') === e)
        return { x, y }
    }
    throw new Error('Top chip is outside its stack hit area')
  })
  await page.mouse.move(at.x, at.y)
  await expect(slot.locator('.tag')).toHaveText('50')
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await expect(page.locator('.hold')).toHaveAttribute('data-c', '1,0,0')
}

for (const reducedMotion of ['no-preference', 'reduce'] as const)
  test(
    `chip.one-place: a remote exchange keeps its arrivals through a drag preview (${reducedMotion})`,
    { tag: ['@laptop', '@firefox'] },
    async ({ page, browser, viewport }) => {
      test.setTimeout(60_000)
      // Each run gets its own actual server and permanent room. No shared room creation quota or data.
      const server = spawn(process.execPath, ['src/server.ts'], {
        env: { ...process.env, PORT: '0', TABLE_KEY: 'dev', REDIS_URL: '' },
        stdio: ['ignore', 'pipe', 'inherit']
      })
      let output = ''
      server.stdout.on('data', (chunk: Buffer) => {
        output += chunk.toString()
      })
      // Keep the observer's held mouse independent of focus in the other browsers.
      const otherBrowser = await browser.browserType().launch()
      const people = await Promise.all(
        ['Giver', 'Holder'].map(async name => {
          const context = await otherBrowser.newContext({
            viewport: viewport!,
            locale: 'en-US'
          })
          return { name, context, page: await context.newPage() }
        })
      )
      try {
        let holdings: Holding[] = []
        page.on('websocket', ws =>
          ws.on('framereceived', ({ payload }) => {
            const view = JSON.parse(String(payload)) as { players?: Holding[] }
            if (view.players)
              holdings = view.players
                .map(({ name, has, chips }) => ({ name, has, chips }))
                .sort((a, b) => a.name.localeCompare(b.name))
          })
        )
        const money = (giver: number[], holder: number[]) => [
          { name: 'Giver', has: giver, chips: 300 },
          { name: 'Holder', has: holder, chips: 300 },
          { name: 'Observer', has: normalMix, chips: 300 }
        ]
        await expect.poll(() => output).toMatch(/open on port \d+/)
        const link = `http://localhost:${/open on port (\d+)/.exec(output)![1]}/t/dev?lang=en`
        await page.emulateMedia({ reducedMotion })
        await page.goto(link)
        await sit(page, 'Observer')
        for (const person of people) {
          await person.page.goto(link)
          await sit(person.page, person.name)
          await expect(rival(page, person.name)).toBeVisible()
        }
        const [giver, holder] = people.map(p => p.page)
        const mix = (p: Page) =>
          p
            .locator('.purse .stock g.c')
            .evaluateAll(chips =>
              ['k', 'r', 'w'].map(
                k => chips.filter(c => c.getAttribute('data-c') === k).length
              )
            )
        expect(await mix(giver)).toEqual(normalMix)
        expect(await mix(holder)).toEqual(normalMix)
        await expect.poll(() => holdings).toEqual(money(normalMix, normalMix))
        // The observer keeps one of their own chips in their fingers while two other people change money.
        await holdBlack(page, { x: viewport!.width - 35, y: 35 })
        const target =
          reducedMotion === 'reduce' ? '.rival .own .stock g.c' : '[data-fly]'
        await page.evaluate(target => {
          // eslint-disable-next-line @typescript-eslint/unbound-method
          const animate = Element.prototype.animate
          Element.prototype.animate = function (frames, options) {
            const animation = animate.call(this, frames, options)
            if (this.matches(target)) {
              animation.pause()
              animation.currentTime = 0
            }
            return animation
          }
        }, target)
        // A real browser drag, sent through the actual room server.
        const to = await middle(rival(giver, 'Holder'))
        await holdBlack(giver, to)
        await giver.mouse.up()
        await expect.poll(() => mix(giver)).toEqual([3, 13, 20])
        await expect.poll(() => mix(holder)).toEqual([5, 3, 20])
        await expect
          .poll(() => holdings)
          .toEqual(money([3, 13, 20], [5, 3, 20]))
        await expect(page.locator('.hold')).toHaveAttribute('data-c', '1,0,0')
        // A preview replaces stock nodes. Query and read the animations in
        // one page evaluation, so none can be read from a detached node array.
        const arrivals = () =>
          page.evaluate(
            target =>
              [...document.querySelectorAll(target)]
                .flatMap(e => e.getAnimations())
                .filter(a => a.playState === 'paused')
                .map(a => {
                  const e = (a.effect as KeyframeEffect).target!
                  return `${e.getAttribute('data-fly') ?? e.getAttribute('data-id')}:${String(a.currentTime)}`
                })
                .sort(),
            target
          )
        await expect.poll(async () => (await arrivals()).length).toBe(6)
        // Capture the chip identities and the original Animation objects
        // together, before any drag preview is changed.
        const firstAnimations = await page.evaluateHandle(target => {
          const animations = [...document.querySelectorAll(target)]
            .flatMap(e => e.getAnimations())
            .filter(a => a.playState === 'paused')
          const ids = animations
            .map(a => {
              const e = (a.effect as KeyframeEffect).target!
              return `${e.getAttribute('data-fly') ?? e.getAttribute('data-id')}:${String(a.currentTime)}`
            })
            .sort()
          return { animations, ids }
        }, target)
        const firstArrivals = await firstAnimations.evaluate(s => s.ids)
        expect(firstArrivals).toHaveLength(6)
        expect(new Set(firstArrivals).size).toBe(6)
        expect(firstArrivals.every(id => id.endsWith(':0'))).toBe(true)
        const originalStillMoving = () =>
          firstAnimations.evaluate(
            ({ animations }) =>
              animations.filter(a => a.playState === 'paused').length
          )
        const currentlyOriginal = () =>
          firstAnimations.evaluate(({ animations }, target) => {
            const current = [...document.querySelectorAll(target)]
              .flatMap(e => e.getAnimations())
              .filter(a => a.playState === 'paused')
            return (
              current.length ===
                animations.filter(a => a.playState === 'paused').length &&
              current.every(a => animations.includes(a))
            )
          }, target)
        const snapshot = async () =>
          page.evaluate(() => {
            const value = (e: Element) =>
              ({ k: 50, r: 10, w: 1 })[e.getAttribute('data-c')!] ?? 0
            const groups = [
              ...document.querySelectorAll('.rival[data-id] .own')
            ].map(own => {
              const stock = [...own.querySelectorAll('.stock g.c')]
              const visible = stock.filter(
                c => Number(getComputedStyle(c).opacity) > 0
              )
              return {
                label: Number(own.querySelector('.n')?.textContent),
                worth: visible.reduce((n, c) => n + value(c), 0),
                total: stock.reduce((n, c) => n + value(c), 0)
              }
            })
            const copies = [...document.querySelectorAll('[data-fly]')]
              .map(f => {
                const id = f.getAttribute('data-fly')
                const real = document.querySelector(`g.c[data-id="${id}"]`)
                return real &&
                  Number(getComputedStyle(real).opacity) === 0 &&
                  Number(getComputedStyle(f).opacity) > 0
                  ? null
                  : id
              })
              .filter(Boolean)
            const ids = [...document.querySelectorAll('g.c[data-id]')].map(
              chip => chip.getAttribute('data-id')
            )
            const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i)
            return { groups, copies, duplicates }
          })
        const check = async () => {
          const state = await snapshot()
          expect(state.copies, JSON.stringify(state)).toEqual([])
          expect(state.duplicates, JSON.stringify(state)).toEqual([])
          expect(state.groups).toHaveLength(2)
          expect(
            state.groups.every(g => g.label === g.worth && g.total === 300),
            JSON.stringify(state)
          ).toBe(true)
          return state.groups.reduce((n, g) => n + g.label, 0)
        }
        expect(await check()).toBe(500)
        // Moving over a rival replaces both rivals' preview stock drawings.
        for (const name of ['Giver', 'Holder']) {
          const to = await middle(rival(page, name))
          await page.mouse.move(to.x, to.y, { steps: 2 })
          expect(await check()).toBe(500)
          expect(await arrivals()).toEqual(firstArrivals)
          expect(await originalStillMoving()).toBe(6)
          expect(await currentlyOriginal()).toBe(true)
        }
        const finish = async (all: boolean) =>
          page.evaluate(
            async ({ target, all }) => {
              const anims = [...document.querySelectorAll(target)]
                .flatMap(e => e.getAnimations())
                .filter(a => a.playState === 'paused')
              const chosen = all ? anims : anims.slice(0, 1)
              const value = chosen.reduce((n, a) => {
                const e = (a.effect as KeyframeEffect).target!
                const chip = e.matches('g.c') ? e : e.querySelector('g.c')!
                return (
                  n +
                  ({ k: 50, r: 10, w: 1 }[chip.getAttribute('data-c')!] ?? 0)
                )
              }, 0)
              for (const a of chosen) a.finish()
              await Promise.all(chosen.map(a => a.finished.catch(() => {})))
              return value
            },
            { target, all }
          )
        const landed = await finish(false)
        expect(await check()).toBe(500 + landed)
        expect(await arrivals()).toHaveLength(5)
        expect(await originalStillMoving()).toBe(5)
        expect(await currentlyOriginal()).toBe(true)
        // Reverse the exchange while five chips are still on their way. The full table update interrupts those flights.
        for (const p of [giver, holder]) {
          await expect(p.locator('[data-fly], .hold')).toHaveCount(0)
          await p.locator('.bar:not(.wait)').waitFor()
        }
        await holdBlack(holder, await middle(rival(holder, 'Giver')))
        await holder.mouse.up()
        await expect.poll(() => holdings).toEqual(money(normalMix, normalMix))
        await expect.poll(async () => (await arrivals()).length).toBe(6)
        await expect(page.locator('.hold')).toHaveAttribute('data-c', '1,0,0')
        expect(await check()).toBe(500)
        expect(await originalStillMoving()).toBe(0)
        await firstAnimations.dispose()
        // The browser can also cancel a current animation without a replacement.
        // Its destination becomes visible and its count advances in the same completion.
        const cancelled = await page.evaluate(async target => {
          const a = [...document.querySelectorAll(target)]
            .flatMap(e => e.getAnimations())
            .find(a => a.playState === 'paused')!
          const e = (a.effect as KeyframeEffect).target!
          const chip = e.matches('g.c') ? e : e.querySelector('g.c')!
          const value =
            { k: 50, r: 10, w: 1 }[chip.getAttribute('data-c')!] ?? 0
          const done = a.finished.catch(() => {})
          a.cancel()
          await done
          return value
        }, target)
        expect(await check()).toBe(500 + cancelled)
        expect(await arrivals()).toHaveLength(5)
        // The owner's release removes the offer and redraws the table again.
        await page.mouse.move(viewport!.width - 35, 35, { steps: 2 })
        await page.mouse.up()
        await expect(page.locator('.hold')).toHaveCount(0)
        await check()
        await finish(true)
        await check()
        expect(await arrivals()).toHaveLength(0)
        await expect(page.locator('.purse .n')).toHaveText('300')
        expect(await mix(page)).toEqual(normalMix)
        expect(await mix(giver)).toEqual(normalMix)
        expect(await mix(holder)).toEqual(normalMix)
        expect(holdings).toEqual(money(normalMix, normalMix))
      } finally {
        await otherBrowser.close()
        if (server.exitCode === null && server.signalCode === null) {
          server.kill('SIGTERM')
          await once(server, 'exit')
        }
      }
    }
  )

// A large heap deliberately represents up to 84 chips of each colour. Its label still counts the real heap.
test(
  'heap.number-is-the-heap: the count includes chips beyond the drawn heap',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const table = E.newTable()
    for (const id of ['a', 'b', 'c', 'd']) E.sit(table, id, id)
    E.swap(table, 'a', 2, 'b')
    E.swap(table, 'a', 2, 'b')
    E.leave(table, 'a')
    // Older rooms could issue the usual stack after all 80 whites were in play.
    // Recreate that saved holding so the test still exercises the 84-chip drawing limit.
    table.players.push({ id: 'e', name: 'e', has: [4, 8, 20], chips: 300 })
    E.deal(table, () => 0)
    const hand = table.hand!
    for (const seat of hand.seats) E.pick(table, seat.id, seat.down.slice(0, 2))
    E.nextCard(table)
    const turn = () => hand.seats[hand.turn].id
    while (!hand.due) E.act(table, turn(), { k: 'check' })
    E.nextCard(table)
    while (!hand.due) {
      const id = turn()
      const c = E.plus(E.player(table, id).has, [1, 0, 0], -1)
      E.act(
        table,
        id,
        hand.high ? { k: 'call', c } : { k: 'raise', to: 249, c }
      )
    }
    E.nextCard(table)
    expect(hand.pot).toEqual([10, 40, 100])
    const me = 'b'
    const view = {
      ...E.view(table, me, () => true),
      me,
      skipIn: {},
      deal: false
    }
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        if ((JSON.parse(String(raw)) as { t: string }).t === 'hi')
          ws.send('{"hi":1}')
      })
      ws.send(JSON.stringify(view))
    })
    await page.goto('/t/dev?lang=en')
    await expect(page.locator('.pot .heap g.c[data-c=w]')).toHaveCount(84)
    await expect(page.locator('.sum span')).toHaveText('1000')
  }
)
