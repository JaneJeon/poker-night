// @vitest-environment jsdom
// What the page says and what you can press at every moment of a hand, in both languages. No browser is needed for that: where it all
// lies is measured in one (e2e/moments.spec.ts).
// If the words change on purpose: npx vitest run page -u, and then read what changed in test/words/.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments } from '../e2e/moments.ts'

const shell = readFileSync('index.html', 'utf8').match(
  /<body>(.*)<\/body>/s
)![1]
const errors: unknown[] = []
addEventListener('error', e => errors.push(e.error))

// What a browser has and jsdom doesn't, as far as the page needs it. Whoever asks for less movement gets none here.
beforeEach(() => {
  vi.useFakeTimers()
  vi.resetModules() // the page starts anew
  errors.length = 0
  document.body.innerHTML = shell
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {}
  }))
  Element.prototype.animate = () => ({}) as Animation
  Element.prototype.getAnimations = () => []
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(view: unknown, lang: string) {
  history.replaceState(null, '', `/t/dev?lang=${lang}`)
  vi.stubGlobal(
    'WebSocket',
    class {
      readyState = 1
      onmessage?: (e: { data: string }) => void
      constructor() {
        setTimeout(() => this.onmessage?.({ data: JSON.stringify(view) }))
      }
      send() {}
      close() {}
    }
  )
  await import('../src/main.ts')
  await vi.advanceTimersByTimeAsync(2000)
}

// The page as somebody would hear it read out: [something to press], (something that can't be pressed now), and the words between.
function read(e: Element): string[] {
  const text = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
  if (e.matches('.ghost,svg,[hidden]')) return []
  if (e.matches('button,input')) {
    const says =
      text(e.getAttribute('aria-label') ?? e.textContent) ||
      text(e.getAttribute('placeholder'))
    return [(e as HTMLButtonElement).disabled ? `(${says})` : `[${says}]`]
  }
  if (e.hasAttribute('aria-label')) return [text(e.getAttribute('aria-label'))]
  return [...e.childNodes].flatMap(n =>
    n instanceof Element
      ? read(n)
      : text(n.textContent)
        ? [text(n.textContent)]
        : []
  )
}

for (const lang of ['en', 'ko'])
  test(`every moment in words: ${lang}`, async () => {
    const pages: string[] = []
    for (const [i, { name, view }] of moments.entries()) {
      document.body.innerHTML = shell
      vi.resetModules()
      await open(view, lang)
      vi.clearAllTimers() // the page of the moment before must not go on
      expect(errors, name).toEqual([])
      const parts = [
        ...document.querySelectorAll('#app .patch, #app .pot, #app .bar')
      ]
      pages.push(
        [
          `${i + 1}. ${name}`,
          ...parts.map(p => '   ' + read(p).join(' · '))
        ].join('\n')
      )
    }
    await expect(pages.join('\n\n') + '\n').toMatchFileSnapshot(
      `words/${lang}.txt`
    )
  })
