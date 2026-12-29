import { readFileSync } from 'node:fs'
import { vi } from 'vitest'
import type { Message } from '../src/room.ts'

/** The actual legacy page in jsdom, connected to a private supplied table. */
export async function legacyPage(view: Message) {
  const sent: Message[] = []
  document.body.innerHTML = readFileSync('index.html', 'utf8').match(
    /<body>(.*)<\/body>/s
  )![1]
  history.replaceState(null, '', '/t/test?lang=en')
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {}
  }))
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      resume = async () => {}
    }
  )
  // No browser audio is being tested here.
  vi.stubGlobal('fetch', () => Promise.reject(Error('no audio in jsdom')))
  let deliver = (_: Message) => {}
  vi.stubGlobal(
    'WebSocket',
    class {
      readyState = 1
      onmessage?: (e: { data: string }) => void
      constructor() {
        deliver = message => this.onmessage?.({ data: JSON.stringify(message) })
        setTimeout(() => deliver(view))
      }
      send(s: string) {
        sent.push(JSON.parse(s) as Message)
      }
      close() {}
    }
  )
  Element.prototype.animate = function () {
    return {
      finished: Promise.resolve(),
      cancel() {},
      effect: { target: this }
    } as unknown as Animation
  }
  Element.prototype.getAnimations = () => []
  HTMLDialogElement.prototype.close = () => {}
  await import('../src/main.ts')
  await vi.advanceTimersByTimeAsync(2000)
  return { sent, deliver }
}
