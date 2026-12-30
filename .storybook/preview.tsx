import { definePreview } from '@storybook/react-vite'
import '../src/app/base.css'
import { Symbols } from '../src/app/draw/Symbols.tsx'
import '../src/fonts.css'

export default definePreview({
  addons: [],
  parameters: {
    layout: 'fullscreen',
    viewport: {
      options: {
        phone: {
          name: 'Phone',
          styles: { width: '402px', height: '681px' },
          type: 'mobile'
        },
        laptop: {
          name: 'Laptop',
          styles: { width: '1470px', height: '800px' },
          type: 'desktop'
        }
      }
    }
  },
  decorators: [
    Story => (
      <>
        <Symbols />
        <Story />
      </>
    )
  ],
  async afterEach({ id, canvasElement }) {
    if (import.meta.env.MODE !== 'test') return
    await document.fonts.ready
    const buttons = Array.from(canvasElement.querySelectorAll('button'))
    if (!buttons.length) throw Error(id + ' has no controls')
    for (const button of buttons) {
      const { left, right, top, bottom, width, height } =
        button.getBoundingClientRect()
      // Measure the label itself. Icon and language hit areas extend beyond the visible control.
      const contents = document.createRange()
      contents.selectNodeContents(button)
      const label = contents.getBoundingClientRect()
      if (
        left < 0 ||
        right > innerWidth ||
        top < 0 ||
        bottom > innerHeight ||
        !width ||
        !height ||
        label.left < left - 1 ||
        label.right > right + 1 ||
        label.top < top - 1 ||
        label.bottom > bottom + 1
      )
        throw Error(
          id +
            ' clips ' +
            (button.getAttribute('aria-label') ?? button.textContent)
        )
    }

    const { page } = await import('vitest/browser')
    await page.screenshot({
      element: canvasElement,
      path: '../../../shots/gallery/' + innerWidth + '-' + id + '.png'
    })
  }
})
