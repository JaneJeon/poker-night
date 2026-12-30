// @vitest-environment jsdom
// What the page says and what you can press at every moment of a hand, in both languages. No browser is needed for that: where it all
// lies is measured in one (e2e/moments.spec.ts).
// If the words change on purpose: npx vitest run page -u, and then read what changed in test/words/.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments, type Moment } from '../e2e/moments.ts'
import chip from '../art/tab.svg'
import markedChip from '../art/tab-awaited.svg'

const NO_SUCH_ROOM = 4404
// A person's place, the pot, the buttons, and the drawer on the title screen.
const PARTS = '#app .patch, #app .title-ways, #app .pot, #app .bar, #app .case'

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
  ['en', 'Poker night', 'Pick two', 'Your turn'],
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

// Each empty place has the lending outline, whether the winner has collected
// the heap or a hand is being played without that person.
for (const name of [
  'Three are out of chips',
  'You have won every chip',
  'You have stacked every chip',
  'Sis is out of chips'
])
  test(`out.outline-of-a-stack: ${name}`, async () => {
    await open(
      moments.find(m => m.name === name)!,
      'en'
    )
    const all = name !== 'Sis is out of chips'
    const empty = document.querySelectorAll(
      '.patch:not(.free) .stock .loan-outline'
    )
    expect(empty.length).toBe(all ? 3 : 1)
    const canLend =
      name === 'You have won every chip' ||
      name === 'You have stacked every chip'
    for (const target of empty) {
      expect(target.querySelectorAll('.ghost, g.c')).toHaveLength(0)
      expect(target.getAttribute('role')).toBe('img')
      expect(target.getAttribute('aria-label')).toBe(
        canLend ? 'Out of chips, Lend chips' : 'Out of chips'
      )
      expect(target.querySelector('.loan-word')?.textContent).toBe(
        canLend ? 'Lend chips' : undefined
      )
    }
    expect(document.querySelectorAll('.rival.absent')).toHaveLength(0)
    const words = document.querySelector('.cloth')!.textContent
    expect(words).not.toMatch(
      /Out of chips|You have every chip|Someone needs more chips first/
    )
    expect(words.includes('Start over')).toBe(all)
  })
