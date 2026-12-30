import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { follow } from './follow.ts'
import { button } from './buttons.ts'

test(
  'card.four-face-you: cards move smoothly even when frame callbacks run late',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const table = E.newTable()
    for (const id of ['me', 'Robin', 'Avery', 'Sam']) E.sit(table, id, id)
    table.dealer = 'me'
    const view = () =>
      structuredClone({
        ...E.view(table, 'me', () => true),
        me: 'me',
        was: null,
        skipIn: {},
        deal: !E.playing(table)
      })
    const before = view()
    let seed = 71
    const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    E.deal(table, rng, Date.now(), 'me')
    table.v++
    const after = view()
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const animate = Element.prototype.animate
      window.dealtCardFlights = []
      Element.prototype.animate = function (frames, options) {
        const animation = animate.call(this, frames, options)
        const card = this.closest<HTMLElement>('.cards li[data-at]')
        if (
          card &&
          (this === card || this === card.firstElementChild) &&
          (animation.effect as KeyframeEffect)
            .getKeyframes()
            .some(f => f.transform)
        )
          window.dealtCardFlights.push({ card, animation })
        return animation
      }
    })
    await page.routeWebSocket(/\/ws\//, ws => {
      ws.onMessage(raw => {
        const { t } = JSON.parse(String(raw)) as { t: string }
        if (t === 'hi') ws.send('{"hi":1}')
        else if (t === 'deal') ws.send(JSON.stringify(after))
      })
      ws.send(JSON.stringify(before))
    })
    await page.goto('/t/dev?lang=en')
    await button(page, /Deal|Next hand/).waitFor()
    await page.waitForTimeout(450)
    await page.evaluate(() => {
      let frame = 0
      let earlierFrame = requestAnimationFrame(function load() {
        if (++frame % 3 === 1) {
          const start = performance.now()
          while (performance.now() - start < 38) {
            /* a slow earlier frame callback */
          }
        }
        earlierFrame = requestAnimationFrame(load)
      })
      addEventListener(
        'stop-card-clock-load',
        () => cancelAnimationFrame(earlierFrame),
        { once: true }
      )
    })
    await page.evaluate(follow, true)
    await button(page, /Deal|Next hand/).click()
    await page.waitForFunction(
      () =>
        window.dealtCardFlights.length === 16 &&
        window.dealtCardFlights.every(
          ({ animation }) => animation.playState === 'finished'
        )
    )
    await expect(page.locator('.rival .cards li')).toHaveCount(12)
    await expect(page.locator('.me .fan [data-do=mark]')).toHaveCount(4)
    const flight = await page.evaluate(() => ({
      wrong: window.follower.wrong(),
      movingCards: window.follower.movingCardSamples(),
      frames: window.follower.cardFrames()
    }))
    expect(flight.wrong).toEqual([])
    await test.info().attach('loaded first deal observations', {
      body: JSON.stringify(flight),
      contentType: 'application/json'
    })

    // The scheduler can miss the entire flight. Seek each actual finished
    // animation at known animation-clock intervals to obtain real positions.
    // This uses the very same distance bound even if no wall-clock frame
    // happened to contain comparable motion.
    const paths = await page.evaluate(() => {
      const results = []
      let clockCase
      for (const { card, animation } of window.dealtCardFlights) {
        const face = card.firstElementChild!
        const person = card.closest<HTMLElement>('.rival, .me')!
        const id = card.dataset.k!.startsWith('c')
          ? card.dataset.k!
          : `${person.dataset.k} ${card.dataset.k}`
        const { delay, duration } = animation.effect!.getComputedTiming()
        const end = delay! + Number(duration)
        animation.pause()
        const at = (time: number) => {
          animation.currentTime = time
          const r = face.getBoundingClientRect()
          const visible =
            Number(getComputedStyle(card).opacity) > 0 &&
            [...card.children].some(child => {
              const style = getComputedStyle(child)
              return (
                child.matches('.card') &&
                Number(style.opacity) > 0 &&
                style.visibility !== 'hidden'
              )
            })
          return {
            time: Number(animation.currentTime),
            x: r.x + r.width / 2,
            y: r.y + r.height / 2,
            visible
          }
        }
        const wrong: string[] = []
        let moving = 0
        let largest = 0
        let farthest
        let smallestInterval = Infinity
        let largestInterval = 0
        try {
          for (const frame of [33, 50]) {
            for (let time = delay!; time + frame <= end; time += 8) {
              const a = at(time)
              const b = at(time + frame)
              if (!a.visible || !b.visible) continue
              const px = Math.round(Math.hypot(a.x - b.x, a.y - b.y))
              const ms = b.time - a.time
              // Firefox can quantize currentTime. Use the observed interval
              // for the speed bound and verify that the seek was comparable.
              smallestInterval = Math.min(smallestInterval, ms)
              largestInterval = Math.max(largestInterval, ms)
              if (ms <= 0 || Math.abs(ms - frame) > 2)
                wrong.push(`card ${id} advanced ${ms}ms instead of ${frame}ms`)
              if (px > 0) moving++
              if (px > largest) {
                largest = px
                farthest = { from: a, to: b, ms, px }
              }
              if (!clockCase && px > window.follower.cardJumpLimit(1)) {
                const jumps = (wallMs: number, animationMs: number) =>
                  px >
                  window.follower.cardJumpLimit(
                    window.follower.frameGap(wallMs, animationMs)
                  )
                clockCase = {
                  id,
                  from: a,
                  to: b,
                  ms,
                  px,
                  bothShort: jumps(1, 1),
                  wallLater: jumps(ms, 1),
                  animationLater: jumps(1, ms)
                }
              }
              if (px > window.follower.cardJumpLimit(ms))
                wrong.push(`card ${id} jumped ${px} px in ${ms}ms`)
            }
          }
        } finally {
          animation.finish()
        }
        results.push({
          id,
          moving,
          farthest,
          smallestInterval,
          largestInterval,
          wrong
        })
      }
      return { results, clockCase }
    })
    await test.info().attach('measured card flights', {
      body: JSON.stringify(paths),
      contentType: 'application/json'
    })
    expect(paths.results).toHaveLength(16)
    expect(new Set(paths.results.map(path => path.id)).size).toBe(16)
    for (const path of paths.results) {
      expect(
        path.moving,
        `card ${path.id} has measured movement`
      ).toBeGreaterThan(0)
      expect(path.wrong).toEqual([])
    }
    // The comparison must allow the measured motion under either clock
    // ordering, and reject it when both clocks report the shorter interval.
    expect(paths.clockCase).toMatchObject({
      bothShort: true,
      wallLater: false,
      animationLater: false
    })
    // A real discontinuity must still fail the same distance check. Stop the
    // simulated load, then inject between actual follower observations.
    const sample = await page.evaluate(async () => {
      dispatchEvent(new Event('stop-card-clock-load'))
      const card = document.querySelector<HTMLElement>('.rival .cards li')!
      const id = `${card.closest<HTMLElement>('.rival')!.dataset.k} ${card.dataset.k}`
      const face = card.firstElementChild!
      card.style.transition = 'none'
      await window.follower.nextFrame()

      // A card crossing 600px in 50ms exceeds the existing 70 + 9*ms bound.
      // A busy machine may still miss that interval, so retry based on timing
      // alone. The first bounded observation must detect the jump.
      let offset = 0
      const deadline = performance.now() + 5000
      do {
        const before = face.getBoundingClientRect()
        offset = offset === 0 ? 600 : 0
        card.style.transition = 'none' // the table's own drawing takes this away too
        card.style.translate = `${offset}px 0`
        const pushed = card.style.translate // as the browser writes it
        const frame = await window.follower.nextFrame()
        const after = face.getBoundingClientRect()
        const moved = Math.hypot(after.x - before.x, after.y - before.y)
        // The table may draw itself in between. It puts the card back, and lets it slide there.
        const stayed = card.isConnected && card.style.translate === pushed
        const slides = card.getAnimations().length > 0
        if (stayed && !slides && frame.ms <= 50) return { ...frame, moved, id }
      } while (performance.now() < deadline)
      throw new Error('No follower observation within 50ms after stopping load')
    })
    expect(sample.moved).toBeCloseTo(600, 0)
    const fault = `card ${sample.id} jumped ${Math.round(sample.moved)} px`
    expect(sample.faults).toContain(fault)
    const witness = await page.evaluate(
      id => window.follower.cardJumps().find(jump => jump.id === id),
      sample.id
    )
    expect(witness).toMatchObject({
      id: sample.id,
      px: Math.round(sample.moved),
      sameCard: true,
      sameFace: true
    })
    expect(witness!.to.sampledAt).toBeGreaterThan(witness!.from.sampledAt)
    expect(await page.evaluate(() => window.follower.wrong())).toContain(
      `the start: ${fault}`
    )
  }
)

declare global {
  interface Window {
    dealtCardFlights: { card: HTMLElement; animation: Animation }[]
  }
}
