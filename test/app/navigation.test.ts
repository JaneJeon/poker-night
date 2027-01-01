// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { playAlone } from '../../src/app/room/ways-on.ts'

afterEach(() => vi.unstubAllGlobals())

test('leave.goes-to-title: a restored title retains the focus it had when leaving', async () => {
  const assign = vi.fn()
  vi.stubGlobal('location', { search: '?lang=ko', assign })
  const start = document.createElement('button')
  const other = document.createElement('button')
  document.body.append(start, other)
  try {
    start.focus()
    const left = playAlone()
    expect(assign).toHaveBeenCalledWith('/solo?lang=ko')
    other.focus()
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    await left
    expect(document.activeElement).toBe(start)
  } finally {
    start.remove()
    other.remove()
  }
})
