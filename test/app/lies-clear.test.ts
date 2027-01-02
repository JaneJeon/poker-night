// Nothing here is drawn. Where everything lies and stands is worked out, so every moment of whole evenings can be held against the screen.
import { expect, test } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStore } from 'zustand/vanilla'
import { layoutFor, type Box } from '../../src/app/layout/layout.ts'
import { AT_REST, chipSpot, spotOf } from '../../src/app/layout/spot.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { choices } from '../../src/app/signs/choices.ts'
import { Room } from '../../src/room.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import type { TableState } from '../../src/app/state/state.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { TableContext } from '../../src/app/table/context.ts'
import { Labels } from '../../src/app/table/Labels.tsx'
import { WordsContext } from '../../src/app/table/words.ts'
import { written, type Written } from '../../src/app/table/written.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, KINDS } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import type { Words } from '../../src/app/words/words.ts'
import { evening } from './evening.ts'

const ME = 'p0'
const PHONE = { width: 402, height: 681 }
const LAPTOP = { width: 1470, height: 800 }
const TALL_LAPTOP = { width: 1490, height: 1040 }
const NAMES = {
  bots: ['~me', '~1', '~2', '~3'],
  long: ['Ann', 'Grandma Soonja', '할아버지할머니', 'Maximiliana B.']
}

/** Every moment of a few evenings, and what's true of the table then. */
const moments = [1, 2, 3, 4, 5, 6].flatMap(seed =>
  [...evening({ seed, people: 4, hands: 8 })]
    .map(moment => moment(ME))
    .filter(said => said.players.length === 4)
)
const smallerTables = [2, 3].flatMap(people =>
  [1, 2].flatMap(seed =>
    [...evening({ seed, people, hands: 4 })]
      .map(moment => moment(ME))
      .filter(said => said.players.length === people)
  )
)
const heard = (said: Said, names: string[]): TableState => {
  const table = createTable()
  const players = said.players.map((p, i) => ({ ...p, name: names[i] }))
  table.hear({ ...said, players })
  const state = table.store.getState()
  table.stop()
  return state
}

interface Lying extends Box {
  is: string
}
function lying(s: TableState, screen: typeof PHONE) {
  const layout = layoutFor(screen, seatedAround(s.table))
  const things = s.things
    .filter(t => t.place !== 'case')
    .map(t => ({
      ...spotOf(layout, t, aroundOf(s, t)),
      is: `${t.is === 'chip' ? `${t.kind} chip` : 'card'} in ${t.place}`,
      place: t.place
    }))
  const awaited = outlines(s.table!, s.things).flatMap(outline =>
    outline.of !== 'chips'
      ? []
      : KINDS.flatMap((kind, i) =>
          Array.from({ length: outline.chips[i] }, (_, n) => {
            const { place } = outline
            const there = chipsIn(s.things, place, kind).length
            const chip = { place, kind, spot: there + n }
            const box = chipSpot(layout, chip, AT_REST)
            return { ...box, is: `an outline in ${place}`, place }
          })
        )
  )
  return { layout, things, awaited }
}
const words = (s: TableState, screen: typeof PHONE, language: Words) =>
  written({
    layout: layoutFor(screen, seatedAround(s.table)),
    table: s.table!,
    things: s.things,
    hand: s.hand,
    target: s.target,
    quiet: s.quiet,
    words: language,
    landed: place => chipsIn(s.things, place)
  })

/** The letters of a text, without the empty space over and under them. */
const letters = (w: Written): Lying => {
  const lines = w.text.split('\n').length
  const high = w.look === 'lit' ? w.height : w.size * (0.8 + (lines - 1) * 1.12)
  const y = w.y + (w.height - high) / 2
  return { is: `${w.key} "${w.text}"`, x: w.x, y, width: w.width, height: high }
}
/** How far two boxes lie over each other. */
const over = (a: Box, b: Box) =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  )
/** A chip is round, and a pixel of it is not to be seen. */
const TOUCH = 1.5

const screens = {
  phone: PHONE,
  laptop: LAPTOP,
  tallLaptop: TALL_LAPTOP,
  sideways: { width: 844, height: 390 },
  short: { width: 568, height: 320 }
}
const languages = { en, ko }
for (const [device, screen] of Object.entries(screens))
  for (const [who, names] of Object.entries(NAMES)) {
    test(`on a ${device}, with ${who} at the table, no word lies on a word or on a thing`, () => {
      const wrong = new Map<string, string>()
      for (const said of [...moments, ...smallerTables]) {
        const s = heard(said, names)
        const { things, awaited } = lying(s, screen)
        for (const [language, theirs] of Object.entries(languages)) {
          const texts = words(s, screen, theirs).map(letters)
          texts.forEach((text, i) => {
            const others = [...texts.slice(i + 1), ...things, ...awaited]
            for (const other of others)
              if (over(text, other) > TOUCH)
                wrong.set(
                  `${text.is.replace(/\d+/g, 'N')} on ${other.is.replace(/\d+/g, 'N')}`,
                  `${screen.width}×${screen.height} ${language}, hand ${said.hand?.no ?? 0}, ${said.players.length} players: ${text.is} on ${other.is} by ${over(text, other).toFixed(1)}`
                )
            if (text.x < 0 || text.x + text.width > screen.width)
              wrong.set(text.is, `${text.is} is cut off`)
          })
        }
      }
      expect([...wrong.values()]).toEqual([])
    })
  }

test('the corner leaves the former card sizes on taller phones', () => {
  const { mine, others } = layoutFor({ width: 390, height: 844 }, [
    'a',
    'b',
    'c',
    'd'
  ])
  expect(mine.open.size).toBeGreaterThanOrEqual(83.46)
  for (const seat of Object.values(others))
    expect(seat.cards.size).toBeGreaterThanOrEqual(58.89)
})

test('table.phone-left-edge and table.phone-right-edge: everything begins on one line and ends on one line', () => {
  for (const said of moments) {
    const s = heard(said, NAMES.bots)
    const { layout, things } = lying(s, PHONE)
    const left = layout.strip.x
    const right = left + layout.strip.width
    const texts = words(s, PHONE, en)
    const begins = [
      layout.buttons.x,
      ...texts.filter(w => w.key.startsWith('name')).map(w => w.x)
    ]
    const ends = [layout.buttons.x + layout.buttons.width]
    for (const { id } of said.players) {
      const of = (place: string) =>
        things.filter(t => t.place === `${place}:${id}`)
      const black = of('stacks').filter(t => t.is.startsWith('black'))
      if (black.length) begins.push(Math.min(...black.map(t => t.x)))
      const cards = [
        ...of('open'),
        ...of('hidden'),
        ...of('hand'),
        ...of('folded')
      ]
      if (id !== ME && cards.length)
        expect(Math.max(...cards.map(t => t.x + t.width))).toBeCloseTo(
          layout.others[id].cards.x,
          5
        )
      if (id === ME && of('open').length)
        begins.push(Math.min(...of('open').map(t => t.x)))
      if (id === ME && of('hidden').length)
        ends.push(Math.max(...of('hidden').map(t => t.x + t.width)))
    }
    for (const x of begins) expect(x).toBeCloseTo(left, 5)
    for (const x of ends) expect(x).toBeCloseTo(right, 5)
  }
})
test('chip.off-the-table-never: every card and chip lies wholly on every screen', () => {
  for (const [device, screen] of Object.entries(screens))
    for (const said of moments) {
      const { things } = lying(heard(said, NAMES.bots), screen)
      const off = things.filter(
        t =>
          t.x < 0 ||
          t.y < 0 ||
          t.x + t.width > screen.width ||
          t.y + t.height > screen.height
      )
      expect(off.map(t => `${device}: ${t.is}`)).toEqual([])
    }
})

test('wait.you-deal: what stands lit at your place says what the table waits for', () => {
  const cameUp = new Set<string>()
  for (const said of moments) {
    const { hand, dealer } = said
    const seat = hand?.seats.find(s => s.id === ME)
    const isChoosing = hand?.street === 0 && !hand.over && !hand.due
    // Worked out from the hand itself, and not from what the table lights up.
    const expected =
      hand && !hand.over && hand.turn === ME
        ? 'Your turn'
        : isChoosing && seat && !seat.folded && !seat.ready
          ? 'Pick two'
          : dealer === ME && (!hand || hand.over || hand.due)
            ? 'You deal'
            : null
    const state = { ...heard(said, NAMES.bots), quiet: false }
    const lit = words(state, PHONE, en).filter(
      w => w.key === `name ${ME}` && w.look === 'lit'
    )
    expect(lit.map(w => w.text)).toEqual(expected ? [expected] : [])
    if (expected) cameUp.add(expected)
  }
  expect([...cameUp].sort()).toEqual(['Pick two', 'You deal', 'Your turn'])
})

// Unlike the broad sweep above, these expectations come from the actual
// decisions in one room and the viewer's seat, not from lit() or labels().
test('wait.you-deal: the dealer and observer see who deals before and after acting, even if the dealer folded', () => {
  const names = ['Ann', 'Ben', 'Cleo']
  const room = new Room(undefined, 1)
  const [ann, ben] = names
  for (const name of names) {
    room.heard[`${name} browser`] = room.now
    room.take(name, { t: 'sit', name })
  }
  const dealer = room.playerOf[ann]
  const seen = (name: string) => {
    const said = room.view(name)
    if (!('deal' in said)) throw new Error('The room is sealed')
    return heard(said, names)
  }
  const deal = (name: string) => room.take(name, { t: 'deal', v: room.t.v })
  const actions = (s: TableState) => choices(s).map(c => c.hears.t)
  const languages = [
    {
      language: en,
      youDeal: 'You deal',
      yourTurn: 'Your turn',
      pick: 'Pick two'
    },
    {
      language: ko,
      youDeal: '카드 돌릴 차례',
      yourTurn: '내 차례',
      pick: '두 장 고르세요'
    }
  ]
  const renderedLabels = (state: TableState, language: Words) => {
    const table = { ...createTable(), store: createStore(() => state) }
    const layout = layoutFor(PHONE, seatedAround(state.table))
    return renderToStaticMarkup(
      createElement(
        WordsContext,
        { value: language },
        createElement(
          TableContext,
          { value: { table, layout } },
          createElement(Labels)
        )
      )
    )
  }
  const waitsForDealer = () => {
    for (const name of names) {
      const state = seen(name)
      expect(actions(state)).toEqual(name === ann ? ['deal'] : [])
      for (const { language, youDeal, yourTurn } of languages)
        for (const screen of [PHONE, LAPTOP]) {
          const texts = words(state, screen, language)
          const seat = layoutFor(screen, seatedAround(state.table)).seats[
            dealer
          ]
          const nameBox = seat.name
          const byDeck = screen === LAPTOP && name === ann && !state.table!.hand
          const litNames = texts.filter(w => w.look === 'lit')
          expect(litNames).toEqual([
            expect.objectContaining({
              key: `name ${dealer}`,
              text: name === ann ? youDeal : ann
            })
          ])
          const [litName] = litNames
          if (byDeck) {
            expect(litName.x + litName.width / 2).toBeCloseTo(
              seat.deck.x + seat.deck.size / 2
            )
            const gap =
              seat.deck.y - seat.deck.size * 0.304 - litName.y - litName.height
            expect(gap).toBeGreaterThan(0)
            expect(gap).toBeLessThan(litName.height / 2)
          } else {
            expect(litName.y).toBe(nameBox.y)
            expect(litName.x).toBeGreaterThanOrEqual(nameBox.x)
            expect(litName.x + litName.width).toBeLessThanOrEqual(
              nameBox.x + nameBox.width
            )
            if (screen === PHONE || name === ann)
              expect(litName.x).toBe(nameBox.x)
          }
          expect(texts.some(w => w.text === yourTurn)).toBe(false)
          if (screen === PHONE) {
            const html = renderedLabels(state, language)
            expect(html).toMatch(
              new RegExp(
                `<span class="label lit"[^>]*>${name === ann ? youDeal : ann}</span>`
              )
            )
          }
        }
    }
  }

  waitsForDealer() // Ann is first in the room and has the deck.
  expect(() => deal(ben)).toThrow('wait')
  deal(ann)
  for (const name of names) {
    const state = seen(name)
    expect(actions(state)).not.toContain('deal')
    for (const { language, pick, youDeal } of languages) {
      const texts = words(state, PHONE, language)
      expect(
        texts.find(w => w.key === `name ${room.playerOf[name]}`)
      ).toMatchObject({ text: pick, look: 'lit' })
      expect(texts.some(w => w.text === youDeal)).toBe(false)
    }
  }
  const h = room.t.hand!
  for (const name of names) {
    const seat = h.seats.find(s => s.id === room.playerOf[name])!
    room.take(name, { t: 'pick', no: h.no, cards: seat.down.slice(0, 2) })
  }
  waitsForDealer()
  deal(ann)
  // The dealer acts when their real betting turn comes, then the other two check.
  while (!h.due) {
    const id = h.seats[h.turn].id
    const name = names.find(n => room.playerOf[n] === id)!
    const state = seen(name)
    expect(actions(state)).toContain('act')
    expect(actions(state)).not.toContain('deal')
    for (const { language, yourTurn, youDeal } of languages) {
      const texts = words(state, PHONE, language)
      expect(texts.find(w => w.key === `name ${id}`)).toMatchObject({
        text: yourTurn,
        look: 'lit'
      })
      expect(texts.some(w => w.text === youDeal)).toBe(false)
    }
    room.take(name, {
      t: 'act',
      no: h.no,
      n: h.n,
      move: { k: name === ann ? 'fold' : 'check' }
    })
  }
  expect(h.seats.find(s => s.id === dealer)!.folded).toBe(true)
  waitsForDealer()

  deal(ann)
  expect(h.street).toBe(2)
  expect(h.due).toBe(false)
  for (const name of names) {
    const state = seen(name)
    expect(actions(state)).not.toContain('deal')
    for (const { language, youDeal } of languages)
      expect(words(state, PHONE, language).some(w => w.text === youDeal)).toBe(
        false
      )
  }
})

test('end.hand-is-named: on an upright phone your result sits above the cards even when you win', () => {
  let winners = 0
  let others = 0
  for (const said of moments.filter(s => s.hand?.over)) {
    const s = heard(said, NAMES.bots)
    for (const screen of [PHONE, { width: 320, height: 568 }]) {
      const { things } = lying(s, screen)
      for (const language of [en, ko]) {
        const name = words(s, screen, language).find(
          w => w.key === 'hand ' + ME
        )
        if (!name) continue
        const cards = things.filter(
          t => t.place === 'open:' + ME || t.place === 'hidden:' + ME
        )
        expect(cards.length).toBe(7)
        expect(name.y + name.height).toBeLessThanOrEqual(
          Math.min(...cards.map(c => c.y))
        )
        if (said.hand?.over?.gain[ME]) winners++
        else others++
      }
    }
  }
  expect(winners).toBeGreaterThan(0)
  expect(others).toBeGreaterThan(0)
})
