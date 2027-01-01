import { definePreview } from '@storybook/react-vite'
import '../src/app/base.css'
import { Symbols } from '../src/app/draw/Symbols.tsx'
import '../src/fonts.css'
import { tableCheck } from './table-checks.ts'
import { viewports } from './viewports.ts'

export default definePreview({
  addons: [],
  parameters: {
    layout: 'fullscreen',
    viewport: {
      options: {
        phone: {
          name: 'Phone',
          styles: {
            width: viewports.phone.width + 'px',
            height: viewports.phone.height + 'px'
          },
          type: 'mobile'
        },
        laptop: {
          name: 'Laptop',
          styles: {
            width: viewports.laptop.width + 'px',
            height: viewports.laptop.height + 'px'
          },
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
  async afterEach({ id, title, canvasElement, args }) {
    if (import.meta.env.MODE !== 'test') return
    await document.fonts.ready
    await new Promise<void>(done => requestAnimationFrame(() => done()))
    // Capture a settled face, including the delayed dimming of disabled buttons.
    await Promise.allSettled(
      document
        .getAnimations()
        .filter(
          animation =>
            animation.effect?.getComputedTiming().endTime !== Infinity
        )
        .map(animation => animation.finished)
    )

    const expected = import.meta.env.GALLERY_VIEWPORT as {
      width: number
      height: number
    }
    if (innerWidth !== expected.width || innerHeight !== expected.height)
      throw Error(id + ' ran with the wrong viewport')

    // The controls are isolated and must fit. Full-screen stories can have
    // their own assertions, such as a menu that scrolls.
    const control = title.startsWith('Controls/')
    const { page } = await import('vitest/browser')
    await page.screenshot({
      element: control ? canvasElement : document.body,
      path:
        import.meta.env.GALLERY_SCREENSHOTS +
        '/' +
        innerWidth +
        '-' +
        id +
        '.png'
    })
    if (control) measure(id, canvasElement)
    if (title === 'Screens/Table') {
      // Keep the picture even when a historical revision breaks the expectation.
      const check = tableCheck(canvasElement, args.moment, args.initial)
      if (check) {
        const { commands } = await import('vitest/browser')
        const name = innerWidth + '-' + id + '.check.json'
        await commands.writeFile(
          import.meta.env.GALLERY_SCREENSHOTS + '/' + name,
          JSON.stringify(check)
        )
        if (!check.ok) throw Error(id + ' · ' + check.message)
      }
    }
  }
})

function measure(id: string, canvas: HTMLElement) {
  const buttons = Array.from(canvas.querySelectorAll('button'))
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
}
