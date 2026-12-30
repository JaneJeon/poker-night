// @vitest-environment jsdom
// What the page says and what you can press at every moment of a hand, in both languages. No browser is needed for that: where it all
// lies is measured in one (e2e/moments.spec.ts).
// If the words change on purpose: npx vitest run page -u, and then read what changed in test/words/.
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { moments, type Moment } from '../e2e/moments.ts'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { type Said } from '../src/app/things/said.ts'
import { layoutFor } from '../src/app/layout/layout.ts'
import { textWidth } from '../src/app/layout/text.ts'
import { seatedAround } from '../src/app/table/Table.tsx'
import { written } from '../src/app/table/written.ts'
import { choices } from '../src/app/signs/choices.ts'
import { wordsIn } from '../src/app/table/words.ts'
import { lit } from '../src/app/signs/lit.ts'
import { steps } from '../src/app/pace/steps.ts'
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
  let deliver!: (view: unknown) => void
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
        deliver = view => this.onmessage?.({ data: JSON.stringify(view) })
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
  return deliver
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

for (const lang of ['en', 'ko'] as const)
  test(`lost.anyone-can-deal: the away dealer keeps the deck and other players can deal (${lang})`, async () => {
    const room = new Room(undefined, 1e9)
    const sit = (id: string) => {
      E.sit(room.t, id, id[0].toUpperCase() + id.slice(1))
      room.playerOf[id] = id
      room.heard[`${id} line`] = room.now
    }
    for (const id of ['ann', 'ben', 'cleo']) sit(id)
    E.deal(room.t, () => 0, room.now, 'ann')
    const hand = room.t.hand!
    for (const seat of hand.seats)
      room.take(seat.id, {
        t: 'pick',
        no: hand.no,
        cards: seat.down.slice(0, 2)
      })
    room.take('ann', { t: 'deal', v: room.t.v })
    while (!hand.due) {
      const who = hand.seats[hand.turn].id
      room.take(who, {
        t: 'act',
        no: hand.no,
        n: hand.n,
        move: { k: who === 'ann' ? 'fold' : 'check' }
      })
    }
    expect(hand.seats.find(s => s.id === 'ann')?.folded).toBe(true)
    sit('dan') // Sat down after this hand began.
    const words = wordsIn(lang)
    document.head.innerHTML = '<link rel="icon" href="/art/tab.svg">'
    const icon = () =>
      document.querySelector('link[rel="icon"]')?.getAttribute('href')
    const hasDeal = () =>
      [...document.querySelectorAll('.bar button')].some(
        b => b.textContent?.trim() === words.button.deal({ is: 'deal' })
      )
    const show = async (who: string) => {
      const view = room.view(who) as Said
      document.body.innerHTML = shell
      vi.resetModules()
      const deliver = await open({ name: who, ask: '', view }, lang)
      vi.clearAllTimers()
      const shown = written({
        layout: layoutFor({ width: 402, height: 681 }, seatedAround(view)),
        table: view,
        quiet: false,
        words,
        worth: place =>
          E.worth(
            view.players.find(p => place === `stacks:${p.id}`)?.has ?? E.NONE
          )
      })
      return {
        view,
        shown,
        deal: hasDeal(),
        deliver
      }
    }

    // Having folded does not stop a present dealer dealing.
    let screen = await show('ben')
    expect(lit(screen.view, false)).toEqual(['ann'])
    expect(document.querySelector('[data-id="ann"].on')).not.toBeNull()
    expect(screen.view.deal).toBe(false)
    expect(screen.deal).toBe(false)
    screen = await show('ann')
    expect(screen.view.deal).toBe(true)
    expect(screen.deal).toBe(true)
    expect(document.title).toBe(
      `${words.room.title} (${words.youDeal({ say: 'youDeal' })})`
    )
    expect(icon()).toBe(markedChip)

    delete room.heard['ann line']
    for (const who of ['ben', 'cleo', 'dan']) {
      screen = await show(who)
      const allowed = who !== 'dan'
      const cue = allowed
        ? words.youCanDeal({ say: 'youCanDeal' })
        : words.anotherCanDeal({ say: 'anotherCanDeal' })
      expect(screen.view.dealer).toBe('ann')
      expect(document.querySelector('[data-id="ann"] .deck')).not.toBeNull()
      expect(document.querySelector('[data-id="ann"].on')).toBeNull()
      expect(document.querySelector('.me .say .by > b')?.textContent).toBe(cue)
      expect(document.title).toBe(
        allowed ? `${words.room.title} (${cue})` : words.room.title
      )
      expect(icon()).toBe(chip)
      expect(screen.deal).toBe(allowed)
      expect(screen.view.deal).toBe(allowed)
      expect(
        choices({ table: screen.view, quiet: false, things: [] }).some(
          c => c.says.is === 'deal'
        )
      ).toBe(allowed)
      expect(lit(screen.view, false)).toEqual([])
      const name = screen.shown.find(w => w.text === cue && w.look === 'name')
      expect(name).toBeDefined()
      expect(name!.width + 1).toBeGreaterThanOrEqual(textWidth(cue, name!.size))
    }
    // Presence can change without a new hand version on the same open page.
    screen = await show('ben')
    room.heard['ann line'] = room.now
    const returned = room.view('ben') as Said
    expect(returned.v).toBe(screen.view.v)
    expect(steps(screen.view, returned).at(-1)?.table).toBe(returned)
    screen.deliver(returned)
    await vi.advanceTimersByTimeAsync(2000)
    expect(document.querySelector('[data-id="ann"].on')).not.toBeNull()
    expect(document.title).toBe(words.room.title)
    expect(hasDeal()).toBe(false)
    expect(() => room.take('ben', { t: 'deal', v: room.t.v })).toThrow('wait')
    delete room.heard['ann line']
    const leftAgain = room.view('ben') as Said
    expect(steps(returned, leftAgain).at(-1)?.table).toBe(leftAgain)
    screen.deliver(leftAgain)
    await vi.advanceTimersByTimeAsync(2000)
    expect(document.querySelector('[data-id="ann"].on')).toBeNull()
    expect(document.title).toBe(
      `${words.room.title} (${words.youCanDeal({ say: 'youCanDeal' })})`
    )
    expect(icon()).toBe(chip)
    expect(hasDeal()).toBe(true)

    expect(() => room.take('dan', { t: 'deal', v: room.t.v })).toThrow('wait')
    room.take('ben', { t: 'deal', v: room.t.v })
    screen = await show('ben')
    expect(screen.view.dealer).toBe('ann')
    expect(screen.view.hand?.street).toBe(2)
    expect(screen.view.hand?.due).toBe(false)
    expect(screen.deal).toBe(false)
    expect(document.title).not.toContain(
      words.youCanDeal({ say: 'youCanDeal' })
    )
    expect(document.querySelector('.me .say')?.textContent).not.toContain(
      words.youCanDeal({ say: 'youCanDeal' })
    )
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
