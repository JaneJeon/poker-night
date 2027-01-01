import type { Page } from '@playwright/test'

/** Make the actual award take longer than the wait for an Away label.
 * The cards, chips, room connection and browser history are all real. */
export async function slowAward(page: Page) {
  await page.addInitScript(() => {
    const animate = Reflect.get(Element.prototype, 'animate')
    Element.prototype.animate = function (frames, options) {
      if (
        this.matches('svg[data-fly]') &&
        typeof options === 'object' &&
        Number(options.duration) >= 900
      ) {
        options = { ...options, duration: 6000 }
      }
      return animate.call(this, frames, options)
    }
  })
}
