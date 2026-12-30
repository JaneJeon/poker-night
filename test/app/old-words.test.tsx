// @vitest-environment jsdom
// The React table against the client before it: whatever that one said about somebody, at any moment there can be, this one says too.
import { readFileSync } from 'node:fs'
import { createRoot } from 'react-dom/client'
import { expect, test, vi } from 'vitest'
import { everyMoment, type Moment } from '../../e2e/moments.ts'
import type { Said } from '../../src/app/things/said.ts'
import { RoomScreen } from '../../src/app/room/RoomScreen.tsx'
import { visit } from '../../src/app/room/visit.ts'

/** What went on purpose, and where that's written. */
const GONE: [RegExp, string][] = [
  [
    /^(\d+|[JQKA]) of \w+$|^(클로버|하트|다이아|스페이드) /,
    'MODEL.md, rule 1: a card is a thing and carries no label'
  ],
  [
    /^(Black|Red|White) \d|^(검은|빨간|흰) 칩/,
    'MODEL.md, rule 1: so is a chip'
  ],
  [/^(Deal|카드 돌리기)$/, 'MODEL.md, rule 1: so is the deck'],
  [
    /^(Look at your card|내 카드 보기)$/,
    'MODEL.md, rule 5: you lift the edge of the card itself'
  ],
  [
    /^(Pot|판돈) \d/,
    'MODEL.md, chips: the number in the middle counts the heap alone'
  ],
  [/^\d+$/, 'outlines.ts: the number by an outline says what the bet comes to'],
  [/^(Take chips to|칩을 집으면)/, 'owe.no-hint'],
  [/^(Out of chips|칩 없음)$/, 'out.outline-of-a-stack'],
  [/^(Someone needs more chips|칩 떨어진 분이)/, 'out.outline-of-a-stack'],
  [/^(Someone can lend you|누가 칩을)/, 'word.no-explaining'],
  [/^(You have every chip|칩을 다 땄어요)/, 'out.one-has-everything'],
  [
    / deals$|^카드 돌리는 건 /,
    'MODEL.md, words that go: a sentence saying who deals'
  ],
  [
    /’s turn$| 차례예요$|^Waiting for | 고르는 중이에요$/,
    'MODEL.md, the signs: the lit name says who the table waits for'
  ],
  [/ 돌아오면 다시 시작해요$/, 'leave.others-see-away'],
  [
    /^(All in|올인) \d/,
    'MODEL.md, rule 5: chips that make no such amount can’t say it, and the exchange is offered'
  ],
  [/^(Straight|Flush|Full house) ?/, 'the end: the short name of the hand']
]

const shell = readFileSync('index.html', 'utf8').match(
  /<body>(.*)<\/body>/s
)![1]

function browser(view: unknown) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduced-motion'),
    addEventListener() {},
    removeEventListener() {}
  }))
  Element.prototype.animate = () => ({}) as Animation
  Element.prototype.getAnimations = () => []
  vi.stubGlobal(
    'WebSocket',
    class {
      static CONNECTING = 0
      static OPEN = 1
      static CLOSING = 2
      readyState = 1
      onmessage?: (e: { data: string }) => void
      constructor() {
        setTimeout(() => this.onmessage?.({ data: JSON.stringify(view) }))
      }
      send() {}
      close() {}
    }
  )
}
const tidy = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
function read(e: Element): string[] {
  if (e.matches('.ghost,svg,[hidden]')) return []
  if (e.matches('button,input'))
    return [tidy(e.getAttribute('aria-label') ?? e.textContent)]
  if (e.hasAttribute('aria-label') && !e.matches('[role=radiogroup],table'))
    return [tidy(e.getAttribute('aria-label'))]
  return [...e.childNodes].flatMap(n =>
    n instanceof Element
      ? read(n)
      : tidy(n.textContent)
        ? [tidy(n.textContent)]
        : []
  )
}
const app = () => document.getElementById('app')!

async function old({ view }: Moment, lang: string) {
  document.body.innerHTML = `<div id="air"></div>${shell}`
  vi.resetModules()
  history.replaceState(null, '', `/t/dev?lang=${lang}`)
  browser(view)
  await import('../../src/main.ts')
  await vi.advanceTimersByTimeAsync(9000)
  const said = new Map<string, string[]>()
  for (const e of app().querySelectorAll('.rival[data-id]'))
    said.set(e.getAttribute('data-id')!, read(e))
  for (const e of app().querySelectorAll('.me')) said.set('me', read(e))
  for (const e of app().querySelectorAll('.pot,.bar,.strip,.seat,.sealed'))
    said.set('table', [...(said.get('table') ?? []), ...read(e)])
  vi.clearAllTimers()
  return said
}
async function now({ view }: Moment, lang: string) {
  document.body.innerHTML = '<div id="app"></div><div id="over"></div>'
  history.replaceState(null, '', `/t/dev?lang=${lang}`)
  browser(view)
  const root = createRoot(app())
  root.render(<RoomScreen visit={visit('dev')} />)
  for (let i = 0; i < 3; i++) {
    await vi.advanceTimersByTimeAsync(3000)
    await new Promise(setImmediate)
  }
  const all: string[] = []
  const said = new Map<string, string[]>()
  for (const e of app().querySelectorAll('[data-of]')) {
    const id = e.getAttribute('data-of')!.split(' ')[1]
    said.set(id, [...(said.get(id) ?? []), tidy(e.textContent)])
  }
  all.push(...read(app()))
  root.unmount()
  vi.clearAllTimers()
  return { said, all }
}

for (const lang of ['en', 'ko'])
  test(
    `nothing the old client said is missing: ${lang}`,
    { timeout: 600_000 },
    async () => {
      localStorage.clear()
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
      const missing = new Map<string, string>()
      const moments = everyMoment().filter(m => !m.doing && !m.gone && !m.path)
      for (const moment of moments) {
        const before = await old(moment, lang)
        const { said, all } = await now(moment, lang)
        const me = (moment.view as Said).me
        for (const [who, words] of before)
          for (const word of words) {
            const here =
              who === 'me'
                ? [...(said.get(me!) ?? []), ...all]
                : who === 'table'
                  ? all
                  : (said.get(who) ?? [])
            if (here.includes(word) || GONE.some(([gone]) => gone.test(word)))
              continue
            const key = `${who === 'me' || who === 'table' ? who : 'other'}: ${word}`
            if (!missing.has(key)) missing.set(key, `${key} (${moment.name})`)
          }
      }
      vi.useRealTimers()
      expect([...missing.values()]).toEqual([])
    }
  )
