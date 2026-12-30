import { expect, test } from '@playwright/test'
import * as E from '../src/engine.ts'
import { button, NEXT_HAND } from './buttons.ts'

// One whole path can cross most of a laptop, even when both ends belong to the same player.
// Sample the actual paused browser animations, so a busy machine doesn't hide an overly fast flight.
test(
  'chip.moves-from-where-it-is: the won heap travels back to the stacks',
  { tag: ['@laptop', '@firefox'] },
  async ({ page }) => {
    const table = E.newTable()
    let seed = 71
    const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
    for (const name of ['me', 'Robin', 'Avery', 'Sam']) E.sit(table, name, name)
    E.deal(table, rng, Date.now(), 'me')
    const actor = () => table.hand!.seats[table.hand!.turn].id
    const play = (move: E.Move) => E.act(table, actor(), move)
    const reachMe = () => {
      while (actor() !== 'me') play({ k: 'check' })
    }
    for (const s of table.hand!.seats) E.pick(table, s.id, s.down.slice(0, 2))
    E.nextCard(table)
    reachMe()
    play({ k: 'raise', to: 4 })
    while (!table.hand!.due) play({ k: 'call' })
    E.nextCard(table)
    reachMe()
    play({ k: 'raise', to: 11 })
    while (!table.hand!.due) play({ k: 'call' })
    E.nextCard(table)
    reachMe()
    play({ k: 'raise', to: 1 })
    while (E.playing(table)) play({ k: 'fold' })
    expect(table.hand!.over!.win).toBe('me')
    const view = () =>
      structuredClone({
        ...E.view(table, 'me', () => true),
        me: 'me',
        was: null,
        skipIn: {},
        deal: !E.playing(table)
      })
    table.v = 1
    const before = view()
    E.deal(table, rng, Date.now(), 'me')
    table.v++
    const after = view()

    await page.addInitScript(() => {
      // The captured method is always called with the element below.
      // eslint-disable-next-line @typescript-eslint/unbound-method
      const animate = Element.prototype.animate
      window.chipFlights = []
      Element.prototype.animate = function (frames, options) {
        const animation = animate.call(this, frames, options)
        if (this.matches('[data-fly]')) {
          animation.pause()
          animation.currentTime = 0
          window.chipFlights.push({ element: this, animation })
        }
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
    await page.locator('.me .won .heap .stack').first().waitFor()
    await page.waitForTimeout(450)
    const previous = await page.evaluate(() =>
      Object.fromEntries(
        [
          ...document.querySelectorAll<SVGGraphicsElement>(
            '.me .won g.c[data-id]'
          )
        ].map(e => {
          const r = e.firstElementChild!.getBoundingClientRect()
          return [
            e.dataset.id!,
            { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
          ]
        })
      )
    )
    await button(page, NEXT_HAND).click()
    await page.waitForFunction(() => window.chipFlights.length > 0)
    const { count, wrong } = await page.evaluate(previous => {
      const fromHeap = window.chipFlights.filter(f =>
        Object.hasOwn(previous, f.element.getAttribute('data-fly')!)
      )
      const wrong: string[] = []
      const centre = (chip: Element) => {
        const r = chip.firstElementChild!.getBoundingClientRect()
        return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }
      }
      const at = (flight: Element) => centre(flight.querySelector('g.c')!)
      const distance = (
        a: { x: number; y: number },
        b: { x: number; y: number }
      ) => Math.hypot(a.x - b.x, a.y - b.y)
      for (const { element, animation } of fromHeap) {
        const id = element.getAttribute('data-fly')!
        animation.currentTime = 0
        const start = at(element)
        if (distance(start, previous[id]) > 2)
          wrong.push(`chip ${id} did not start at its heap`)
        const duration = Number(animation.effect!.getComputedTiming().duration)
        for (const frame of [33, 50]) {
          for (let time = 0; time + frame <= duration; time += 8) {
            animation.currentTime = time
            const a = at(element)
            animation.currentTime = time + frame
            const moved = distance(a, at(element))
            // The same bound as the frame-by-frame follower, with an actual animation time interval.
            if (moved > 60 + frame * 5) {
              wrong.push(
                `chip ${id} moved ${Math.round(moved)}px in ${frame}ms`
              )
              break
            }
          }
        }
        animation.currentTime = duration
        const destination = document.querySelector(`#app g.c[data-id="${id}"]`)
        if (!destination || distance(at(element), centre(destination)) > 2)
          wrong.push(`chip ${id} did not reach its place`)
      }
      return { count: fromHeap.length, wrong }
    }, previous)
    expect(Object.keys(previous).length).toBeGreaterThan(0)
    expect(count).toBe(Object.keys(previous).length)
    expect(wrong).toEqual([])
  }
)

declare global {
  interface Window {
    chipFlights: { element: Element; animation: Animation }[]
  }
}
