// @vitest-environment jsdom
// What the page says and what you can press at every moment of a hand, in both languages. No browser is needed for that: where it all
// lies is measured in one (e2e/moments.spec.ts).
// If the words change on purpose: npx vitest run page -u, and then read what changed in test/words/.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments, type Moment } from '../e2e/moments.ts'

const NO_SUCH_ROOM = 4404
// A person's place, the pot, the buttons, and the drawer on the title screen.
const PARTS = '#app .patch, #app .pot, #app .bar, #app .case'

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
  let receive = (_view: unknown) => {}
  vi.stubGlobal(
    'WebSocket',
    class {
      readyState = 1
      onmessage?: (e: { data: string }) => void
      onclose?: (e: { code: number }) => void
      constructor() {
        receive = view => this.onmessage?.({ data: JSON.stringify(view) })
        setTimeout(() => {
          if (gone) this.onclose?.({ code: NO_SUCH_ROOM })
          else this.onmessage?.({ data: JSON.stringify(view) })
        })
      }
      send(raw: string) {
        if (raw === '{"t":"hi"}')
          setTimeout(() => this.onmessage?.({ data: '{"hi":1}' }))
      }
      close() {}
    }
  )
  await import('../src/main.ts')
  await vi.advanceTimersByTimeAsync(2000)
  return receive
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

const firstRoom = moments.find(
  m => m.name === 'Two of four there, you have the deck'
)!
type RawRoom = Record<string, unknown> & {
  players: { id: string; on: boolean }[]
}
const roomView = firstRoom.view as RawRoom
const displayed = (selector: string) =>
  document.querySelector(selector)?.textContent?.trim()

for (const lang of ['en', 'ko']) {
  const words = {
    change:
      lang === 'en'
        ? 'Need change for the ante'
        : '흰 칩을 준비해야 시작할 수 있어요',
    waits: lang === 'en' ? 'Waiting for Mom' : 'Mom님이 돌아오면 다시 시작해요',
    next: lang === 'en' ? 'Mom deals' : '카드 돌리는 건 Mom 차례예요'
  }

  test(`an impossible ante closes the dealer's invitation until change is available: ${lang}`, async () => {
    const blocked = { ...roomView, deal: false, dealBlocked: 'change' }
    const receive = await open({ ...firstRoom, view: blocked }, lang)
    expect(displayed('.me .say b')).toBe(words.change)
    expect(document.querySelector('[data-do=deal], .deck.soon')).toBeNull()
    expect(document.querySelector('.me .deck')).not.toBeNull()

    receive(roomView)
    await vi.advanceTimersByTimeAsync(2000)
    expect(displayed('.me .say b')).not.toBe(words.change)
    expect(document.querySelector('.me button.deck.soon')).not.toBeNull()
    expect(document.querySelector('.keys [data-do=deal]')).not.toBeNull()
    expect(errors).toEqual([])
  })

  test(`another seat sees no deal invitation after an impossible ante: ${lang}`, async () => {
    const available = { ...roomView, dealer: 'mom', deal: false }
    const receive = await open({ ...firstRoom, view: available }, lang)
    await vi.advanceTimersByTimeAsync(8000)
    expect(
      document.querySelector('.rival[data-id=mom].on .deck.soon')
    ).not.toBeNull()
    expect(displayed('.me .say b')).toBe(words.next)

    receive({ ...available, dealBlocked: 'change' })
    await vi.advanceTimersByTimeAsync(8000)
    expect(
      document.querySelector('.rival.on, .deck.soon, [data-do=deal]')
    ).toBeNull()
    expect(document.querySelector('.rival[data-id=mom] .deck')).not.toBeNull()
    expect(displayed('.me .say')).toBe('')
    expect(errors).toEqual([])
  })

  test(`a finished hand stays visible while the keeper needs ante change: ${lang}`, async () => {
    const ended = moments.find(m => m.name === 'The end, cards compared')!
    await open(
      {
        ...ended,
        view: { ...(ended.view as RawRoom), deal: false, dealBlocked: 'change' }
      },
      lang
    )
    expect(displayed('.me .say b')).toBe(words.change)
    expect(document.querySelector('.me .won .word')).not.toBeNull()
    expect(document.querySelector('.me .cards li')).not.toBeNull()
    expect(document.querySelector('.deck.soon, [data-do=deal]')).toBeNull()
    expect(errors).toEqual([])
  })

  test(`ordinary waiting and the next card during a hand remain available: ${lang}`, async () => {
    const away = {
      ...roomView,
      deal: false,
      players: roomView.players.map(p => ({ ...p, on: p.id === 'me' }))
    }
    await open({ ...firstRoom, view: away }, lang)
    expect(displayed('.me .say b')).toBe(words.waits)
    expect(document.querySelector('.deck.soon, [data-do=deal]')).toBeNull()
    vi.clearAllTimers()
    vi.resetModules()
    document.body.innerHTML = shell

    const due = moments.find(m => m.name === 'Everyone’s two are up')!
    await open(
      { ...due, view: { ...(due.view as RawRoom), dealer: 'me', deal: true } },
      lang
    )
    expect(document.querySelector('.keys [data-do=deal]')).not.toBeNull()
    expect(document.querySelector('.me button.deck.soon')).not.toBeNull()
    expect(errors).toEqual([])
  })
}
