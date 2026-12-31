import type { Locator, Page } from '@playwright/test'

export type Point = { x: number; y: number }

export async function middle(locator: Locator): Promise<Point> {
  const box = (await locator.boundingBox())!
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

// Chromium is the Playwright project that can drive a finger down, along and up.
export async function hand(page: Page, touch: boolean) {
  if (!touch)
    return {
      async down(at: Point) {
        await page.mouse.move(at.x, at.y)
        await page.mouse.down()
      },
      move: (at: Point) => page.mouse.move(at.x, at.y, { steps: 8 }),
      up: () => page.mouse.up()
    }
  const session = await page.context().newCDPSession(page)
  let at: Point
  return {
    async down(point: Point) {
      at = point
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [at]
      })
    },
    async move(point: Point) {
      const from = at
      const steps = Math.max(
        1,
        Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / 12)
      )
      for (let i = 1; i <= steps; i++) {
        at = {
          x: from.x + ((point.x - from.x) * i) / steps,
          y: from.y + ((point.y - from.y) * i) / steps
        }
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [at]
        })
      }
    },
    async up() {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: []
      })
    },
    async cancel() {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchCancel',
        touchPoints: []
      })
    }
  }
}
