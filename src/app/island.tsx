import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { WordsContext } from './table/words.ts'
import { en } from './words/en.ts'
import { ko } from './words/ko.ts'

const roots = new Map<Element, Root>()

const removals = new MutationObserver(() => {
  for (const [at, root] of roots) {
    if (at.isConnected) continue
    root.unmount()
    roots.delete(at)
  }
})

/**
 * Draws a React part in an element of the old client, at once: whoever measures the page next finds it there. The element needs a
 * `data-k` of its own, so that `morph()` never takes it for another one.
 */
export function island(at: Element, content: ReactNode) {
  let root = roots.get(at)
  if (!root) {
    at.setAttribute('data-island', '')
    root = createRoot(at)
    roots.set(at, root)
    removals.observe(document, { childList: true, subtree: true })
  }
  const words = document.documentElement.lang === 'ko' ? ko : en
  flushSync(() =>
    root.render(<WordsContext value={words}>{content}</WordsContext>)
  )
}
