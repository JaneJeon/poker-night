// @vitest-environment jsdom
// What the page says and what you can press at every moment of a hand, in both languages. No browser is needed for that: where it all
// lies is measured in one (e2e/moments.spec.ts).
// If the words change on purpose: npx vitest run page -u, and then read what changed in test/words/.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments, type Moment } from '../e2e/moments.ts'
import { worth, type Chips } from '../src/engine.ts'
import { Room } from '../src/room.ts'
import chip from '../art/tab.svg'
import markedChip from '../art/tab-awaited.svg'

const NO_SUCH_ROOM = 4404
// The strip, a person's place, the pot, the buttons and the drawer on the title.
const PARTS =
  '#app .strip, #app .patch, #app .title-ways, #app .pot, #app .bar, #app .case'

const shell = readFileSync('index.html', 'utf8').match(
  /<body>(.*)<\/body>/s
)![1]
const errors: unknown[] = []
addEventListener('error', e => errors.push(e.error))

// What a browser has and jsdom doesn't, as far as the page needs it. Whoever asks for less movement gets none here.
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
  vi.resetModules() // the page starts anew
  errors.length = 0
  document.body.innerHTML = shell
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {}
  }))
  Element.prototype.animate = () => ({}) as Animation
  Element.prototype.getAnimations = () => []
  HTMLDialogElement.prototype.close = () => {}
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(moment: Moment, lang: string) {
  const { view, path = '/t/dev', keep = {}, gone } = moment
  history.replaceState(null, '', `${path}?lang=${lang}`)
  localStorage.clear()
  for (const k in keep) localStorage.setItem(k, keep[k])
  vi.stubGlobal(
    'WebSocket',
    class {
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
  await import('../src/main.ts')
  await vi.advanceTimersByTimeAsync(2000)
}

// The page as somebody would hear it read out: [something to press], (something that can't be pressed now), and the words between.
function read(e: Element): string[] {
  const text = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
  if (e.matches('.ghost,svg,[hidden]')) return []
  if (e.matches('button,input')) {
    const says =
      text(
        e.getAttribute('aria-label') ??
          e.querySelector('.button-label')?.textContent ??
          e.textContent
      ) || text(e.getAttribute('placeholder'))
    return [(e as HTMLButtonElement).disabled ? `(${says})` : `[${says}]`]
  }
  if (e.hasAttribute('aria-label') && !e.matches('[role=radiogroup]'))
    return [text(e.getAttribute('aria-label'))]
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
    for (const [i, moment] of moments.entries()) {
      if (moment.doing) continue // that takes a hand on the page (e2e/moments.spec.ts)
      document.body.innerHTML = shell
      vi.resetModules()
      await open(moment, lang)
      vi.clearAllTimers() // the page of the moment before must not go on
      expect(errors, moment.name).toEqual([])
      const parts = [...document.querySelectorAll(PARTS)]
        .map(p => read(p).join(' · '))
        .filter(Boolean)
      pages.push(
        [`${i + 1}. ${moment.name}`, ...parts.map(p => '   ' + p)].join('\n')
      )
    }
    await expect(pages.join('\n\n') + '\n').toMatchFileSnapshot(
      `words/${lang}.txt`
    )
  })

for (const lang of ['en', 'ko'])
  for (const momentName of ['Before the first hand', 'Everyone’s two are up'])
    test(`wait.no-sentence: ${momentName}, ${lang}`, async () => {
      const moment = moments.find(m => m.name === momentName)!
      await open(moment, lang)
      await vi.advanceTimersByTimeAsync(8000)
      expect(document.querySelector('.me .say')?.textContent).toBe('')
      expect(
        document.querySelector('.rival[data-id=dad].on .deck.soon')
      ).not.toBeNull()
    })

test('what React has drawn stays when the old client draws the page anew', async () => {
  vi.stubGlobal(
    'AudioContext',
    class {
      close = () => Promise.resolve()
      resume = () => Promise.resolve()
    }
  )
  await open(
    moments.find(m => m.name === 'A new room before you sit down')!,
    'en'
  )
  const korean = document.querySelector<HTMLElement>('[role=radio][lang=ko]')!
  korean.click()
  expect(document.querySelector('label')?.textContent).toBe('이름')
  expect(korean.isConnected).toBe(true)
  expect(korean.getAttribute('aria-checked')).toBe('true')
})

// tab.names-the-game: an action belongs after the localised name; the icon returns to its ordinary chip.
test.each([
  ['en', 'Poker Night', 'Pick two', 'Your turn'],
  ['ko', '포커 한판', '두 장 고르세요', '내 차례']
])(
  'the room tab in %s keeps the game’s name',
  async (lang, name, pick, turn) => {
    document.head.innerHTML = '<link rel="icon" href="/art/tab.svg">'
    for (const [moment, awaited] of [
      ['Choose two to show', pick],
      ['You have chosen, Mom hasn’t', null],
      ['Your turn, 4 to call', turn],
      ['A room that is over', null],
      ['A new room before you sit down', null],
      ['The title screen, first time', null]
    ] as const) {
      document.body.innerHTML = shell
      vi.resetModules()
      await open(
        moments.find(m => m.name === moment)!,
        lang
      )
      vi.clearAllTimers()
      expect(document.title, moment).toBe(
        awaited ? `${name} (${awaited})` : name
      )
      expect(
        document.querySelector('link[rel="icon"]')?.getAttribute('href'),
        moment
      ).toBe(awaited ? markedChip : chip)
    }
  }
)

test('a freed place can still receive an invitation when the case cannot supply a new buy-in', async () => {
  const room = new Room()
  const seated: Record<string, Chips> = {
    Ari: [7, 21, 40],
    Gia: [20, 16, 40],
    Hal: [6, 0, 0]
  }
  for (const [name, has] of Object.entries(seated)) {
    room.t.players.push({ id: name, name, has, chips: worth(has) })
    room.playerOf[name] = name
    room.heard[`${name} socket`] = room.now
  }
  room.t.putAway.push(
    { name: 'Dane', has: [6, 0, 0], lent: 0 },
    ...['Bo', 'Cleo', 'Eli', 'Fran'].map(name => ({
      name,
      has: [0, 0, 0] as Chips,
      lent: 0
    }))
  )
  expect(room.view('guest')).toMatchObject({ newBuyIn: false })
  const before = room.view('Ari')
  expect(() => room.take('guest', { t: 'sit', name: 'Ivy' })).toThrow('case')
  expect(room.take('guest', { t: 'sit', name: 'Dane' })).toBe(true)
  expect(room.nameOf('guest')).toBe('Dane')
  await open(
    {
      name: 'A free place with only enough chips for a return',
      ask: 'Send the link.',
      view: before
    },
    'en'
  )
  expect(document.querySelector('.strip .text-button')?.textContent).toBe(
    'Send the link'
  )
})
