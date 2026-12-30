// @vitest-environment jsdom
// Every word on the page at every moment of a hand, person by person, and every button, in both languages. Where they stand is held
// against everything else in lies-clear.test.ts.
// If the words change on purpose: npx vitest run words -u, and then read what changed in test/words/.
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments, type Moment } from '../../e2e/moments.ts'
import { RoomScreen } from '../../src/app/room/RoomScreen.tsx'
import { TitleScreen } from '../../src/app/room/TitleScreen.tsx'
import type { Said } from '../../src/app/things/said.ts'
import { visit } from '../../src/app/room/visit.ts'

const NO_SUCH_ROOM = 4404
let root: Root | null = null

beforeEach(() => {
  // React keeps the setImmediate it finds first, so that one stays the real one.
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'Date',
      'performance'
    ]
  })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {}
  }))
})
afterEach(() => {
  root?.unmount()
  root = null
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** The page anew, with a server that says one thing. */
async function open(moment: Moment, lang: string) {
  const { view, path = '/t/dev', keep = {}, gone } = moment
  root?.unmount()
  vi.clearAllTimers() // the room of the moment before must not go on
  document.body.innerHTML = '<div id="app"></div><div id="over"></div>'
  history.replaceState(null, '', `${path}?lang=${lang}`)
  localStorage.clear()
  for (const k in keep) localStorage.setItem(k, keep[k])
  vi.stubGlobal(
    'WebSocket',
    class {
      static CONNECTING = 0
      static OPEN = 1
      static CLOSING = 2
      readyState = 1
      onmessage?: (e: { data: string }) => void
      onclose?: (e: { code: number }) => void
      constructor() {
        setTimeout(() => {
          if (gone) this.onclose?.({ code: NO_SUCH_ROOM })
          else this.onmessage?.({ data: JSON.stringify(view) })
        })
      }
      send() {}
      close() {}
    }
  )
  root = createRoot(document.getElementById('app')!)
  const isRoom = path.startsWith('/t/')
  root.render(isRoom ? <RoomScreen visit={visit('dev')} /> : <TitleScreen />)
  for (let i = 0; i < 3; i++) {
    await vi.advanceTimersByTimeAsync(500)
    await new Promise(setImmediate)
  }
}

const said = (e: Element) => (e.textContent ?? '').replace(/\s+/g, ' ').trim()

/** What stands there, one line for each person, one for the table and one for what can be pressed. */
function read(view: unknown): string[] {
  const { players = [] } = (view ?? {}) as Partial<Said>
  const lines = new Map<string, string[]>()
  const add = (line: string, word: string) => {
    if (word) lines.set(line, [...(lines.get(line) ?? []), word])
  }
  for (const { name } of players) lines.set(name, [])
  const page = document.getElementById('app')!
  const labels = [...page.querySelectorAll('[data-of]')]
  for (const label of labels) {
    const [, id] = label.getAttribute('data-of')!.split(' ')
    const person = players.find(p => p.id === id)
    add(person?.name ?? 'Table', said(label))
  }
  for (const button of page.querySelectorAll('button,input'))
    add(
      'To press',
      button.getAttribute('aria-label') ??
        (said(button) || 'a field to write in')
    )
  const rest = page.cloneNode(true) as HTMLElement
  rest.querySelectorAll('[data-of],button,input,svg').forEach(e => e.remove())
  for (const e of rest.querySelectorAll('*'))
    if (!e.children.length) add('Beside it', said(e))
  return [...lines].map(([line, words]) => `   ${line}: ${words.join(' · ')}`)
}

for (const lang of ['en', 'ko'])
  test(`every moment in words: ${lang}`, async () => {
    const pages: string[] = []
    for (const [i, moment] of moments.entries()) {
      if (moment.doing) continue // that takes a hand on the page
      await open(moment, lang)
      pages.push([`${i + 1}. ${moment.name}`, ...read(moment.view)].join('\n'))
    }
    await expect(pages.join('\n\n') + '\n').toMatchFileSnapshot(
      `../words/react-${lang}.txt`
    )
  })
