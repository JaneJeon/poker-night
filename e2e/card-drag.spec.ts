import { expect, test } from '@playwright/test'
import { moments } from './moments.ts'
import type { view } from '../src/engine.ts'
import { open, settle } from './table.ts'
import { hand, middle } from './hand.ts'

const FOUR = moments.find(m => m.name === 'Choose two to show')!

test(
  'pick.card-under-finger: drag only the held card to a free spot or back to its own place',
  { tag: ['@laptop', '@firefox', '@finger'] },
  async ({ page, isMobile }) => {
    const { hand: choosing } = FOUR.view as ReturnType<typeof view>
    let redraw!: () => void
    await open(page, FOUR, 'en', socket => {
      redraw = () =>
        socket.send(
          JSON.stringify({
            look: { id: 'mom', i: [], no: choosing!.no, n: choosing!.n }
          })
        )
    })
    const pointer = await hand(page, !!isMobile)
    const cards = page.locator('.me [data-do=mark]')
    const fan = page.locator('.me .fan [data-do=mark]')
    const ids = await fan.evaluateAll(cards =>
      cards.map(card => (card as HTMLElement).dataset.arg!)
    )
    const card = (id: string) => cards.and(page.locator(`[data-arg="${id}"]`))
    const places = () => Promise.all(ids.map(id => middle(card(id))))
    const same = (
      a: { x: number; y: number },
      b: { x: number; y: number },
      tolerance = 1
    ) => {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(tolerance)
    }
    const initial = await places()
    const held = card(ids[0])
    const occupied = card(ids[1])
    // Hold the first place with the second card. Dragging over it must leave it alone.
    await occupied.click()
    await page.mouse.move(0, 0)
    await settle(page)
    const before = await places()
    const free = page.locator('.me .pub .gap')
    const goal = await middle(free)
    let offset = { x: 0, y: 0 }
    const begin = async (off = { x: 0, y: 0 }) => {
      const at = await middle(held)
      if (!isMobile) {
        await page.mouse.move(at.x, at.y)
        await settle(page)
      }
      const start = await middle(held)
      offset = off
      await pointer.down({ x: start.x - off.x, y: start.y - off.y })
      return { x: start.x - off.x, y: start.y - off.y }
    }
    const carry = async (to: { x: number; y: number }) => {
      await pointer.move(to)
      await expect(page.locator('.me .cards li.drag')).toHaveCount(1)
      const now = await places()
      // Pointer events may round coordinates to whole CSS pixels.
      same(now[0], { x: to.x + offset.x, y: to.y + offset.y }, 2)
      for (let i = 1; i < ids.length; i++) same(now[i], before[i])
    }
    const release = async () => {
      await pointer.up()
      await page.mouse.move(0, 0)
      await settle(page)
    }
    // A sideways drag follows without changing the other cards.
    const start = await begin({ x: 8, y: -6 })
    await carry({ x: start.x + 25, y: start.y - 5 })
    // At the height of a spot but well to its left, it must not be offered.
    await carry({ x: 12, y: goal.y })
    await expect(page.locator('.me .pub .here')).toHaveCount(0)
    await release()
    same((await places())[0], initial[0])
    await expect(fan).toHaveCount(3)
    // The filled spot also must not answer or move its card.
    await begin()
    await carry(before[1])
    await expect(page.locator('.me .pub .here')).toHaveCount(0)
    await release()
    same((await places())[0], initial[0])
    // The empty spot answers, and the card lands there.
    await begin()
    await carry(goal)
    await expect(free).toHaveClass(/\bhere\b/)
    // Another person's message redraws the table while your hand stays still.
    await free.evaluate(element =>
      element.setAttribute('data-redraw-probe', '')
    )
    redraw()
    await expect(free).not.toHaveAttribute('data-redraw-probe', '')
    await expect(free).toHaveClass(/\bhere\b/)
    await release()
    await expect(page.locator('.me .pub .sel')).toHaveCount(2)
    same((await places())[1], before[1])
    // A selected card can return to the spot it just left without changing either choice.
    const chosenAt = await middle(held)
    await begin()
    await carry({ x: chosenAt.x - 25, y: chosenAt.y - 20 })
    await carry(chosenAt)
    await release()
    await expect(page.locator('.me .pub .sel')).toHaveCount(2)
    same(await middle(held), chosenAt)
    // Taking it back restores its exact place in the fan.
    await begin()
    await carry({ x: 12, y: goal.y })
    await release()
    for (const [i, at] of (await places()).entries())
      same(at, i === 0 ? initial[0] : before[i])
    await expect(page.locator('.me .pub .sel')).toHaveCount(1)
    await page.keyboard.press('1')
    await settle(page)
    await expect(page.locator('.me .pub .sel')).toHaveCount(2)
    await page.keyboard.press('1')
    await settle(page)
    await expect(page.locator('.me .pub .sel')).toHaveCount(1)
  }
)
