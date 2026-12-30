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

async function openMenu() {
  document.querySelector<HTMLElement>('.strip-end .icon-button')!.click()
  await vi.advanceTimersByTimeAsync(500)
  await new Promise(setImmediate)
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
  const menu = document.querySelector('[role=dialog]')
  for (const e of menu?.querySelectorAll('button,th,td,header > span') ?? [])
    add('In the menu', e.getAttribute('aria-label') ?? said(e))
  return [...lines].map(([line, words]) => `   ${line}: ${words.join(' · ')}`)
}

/** Words that were on the table once and have no place on it, and where that's written. */
const NEVER: [RegExp, string][] = [
  [/Out of chips|칩 없음/, 'out.outline-of-a-stack'],
  [/needs more chips|칩 떨어진 분/, 'out.outline-of-a-stack'],
  [/can lend you|칩을 끌어다/, 'word.no-explaining'],
  [/every chip|칩을 다 땄어요/, 'out.one-has-everything'],
  [/Take chips to|칩을 집으면/, 'owe.no-hint'],
  [
    /[A-Z]\w+ deals|카드 돌리는 건/,
    'MODEL.md, words that go: a sentence saying who deals'
  ],
  [
    /[A-Z]\w+’s turn|Waiting for|고르는 중이에요/,
    'MODEL.md, the signs: the lit name says who the table waits for'
  ],
  [/돌아오면 다시 시작해요/, 'leave.others-see-away']
]

for (const lang of ['en', 'ko'])
  test(`every moment in words: ${lang}`, async () => {
    const pages: string[] = []
    for (const [i, moment] of moments.entries()) {
      await open(moment, lang)
      if (moment.hasMenuOpen) await openMenu()
      pages.push([`${i + 1}. ${moment.name}`, ...read(moment.view)].join('\n'))
    }
    for (const [word, why] of NEVER)
      expect(pages.join('\n'), why).not.toMatch(word)
    await expect(pages.join('\n\n') + '\n').toMatchFileSnapshot(
      `../words/${lang}.txt`
    )
  })
