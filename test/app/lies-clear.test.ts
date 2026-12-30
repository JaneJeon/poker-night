// Nothing here is drawn. Where everything lies and stands is worked out, so every moment of whole evenings can be held against the screen.
import { expect, test } from 'vitest'
import { layoutFor, type Box } from '../../src/app/layout/layout.ts'
import { AT_REST, chipSpot, spotOf } from '../../src/app/layout/spot.ts'
import { groundBox, placeUnder } from '../../src/app/layout/under.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import type { TableState } from '../../src/app/state/state.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { written, type Written } from '../../src/app/table/written.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, KINDS, worthOf } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import type { Words } from '../../src/app/words/words.ts'
import { evening } from './evening.ts'

const ME = 'p0'
const PHONE = { width: 402, height: 681 }
const LAPTOP = { width: 1470, height: 800 }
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
    worth: place => worthOf(chipsIn(s.things, place))
  })

/** The letters of a text, without the empty space over and under them. */
const letters = (w: Written): Lying => {
  const lines = w.text.split('\n').length
  const high = w.look === 'lit' ? w.height : w.size * (0.8 + (lines - 1) * 1.12)
  const y = w.y + (w.height - high) / 2
  return { is: `"${w.text}"`, x: w.x, y, width: w.width, height: high }
}
/** How far two boxes lie over each other. */
const over = (a: Box, b: Box) =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  )
/** A chip is round, and a pixel of it is not to be seen. */
const TOUCH = 1.5

const screens = { phone: PHONE, laptop: LAPTOP }
const languages = { en, ko }
for (const [device, screen] of Object.entries(screens))
  for (const [who, names] of Object.entries(NAMES)) {
    test(`on a ${device}, with ${who} at the table, no word lies on a word or on a thing`, () => {
      const wrong = new Map<string, string>()
      for (const said of moments) {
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
                  `${language}: ${text.is} on ${other.is} by ${over(text, other).toFixed(1)}`
                )
            if (text.x < 0 || text.x + text.width > screen.width)
              wrong.set(text.is, `${text.is} is cut off`)
          })
        }
      }
      expect([...wrong.values()]).toEqual([])
    })
  }

test('others.as-big-as-the-room-allows: nothing on a phone is smaller than in the client before', () => {
  const { mine, others } = layoutFor(PHONE, ['a', 'b', 'c', 'd'])
  expect(mine.stacks.size).toBeGreaterThanOrEqual(50)
  expect(mine.bet.size).toBeGreaterThanOrEqual(32.9)
  expect(mine.open.size).toBeGreaterThanOrEqual(82.2)
  for (const seat of Object.values(others)) {
    expect(seat.stacks.size).toBeGreaterThanOrEqual(28.1)
    expect(seat.bet.size).toBeGreaterThanOrEqual(28.1)
    expect(seat.cards.size).toBeGreaterThanOrEqual(59.6)
    expect(seat.deck.size).toBeGreaterThanOrEqual(30)
  }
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
        ends.push(Math.max(...cards.map(t => t.x + t.width)))
      if (id === ME && of('open').length)
        begins.push(Math.min(...of('open').map(t => t.x)))
      if (id === ME && of('hidden').length)
        ends.push(Math.max(...of('hidden').map(t => t.x + t.width)))
    }
    for (const x of begins) expect(x).toBeCloseTo(left, 5)
    for (const x of ends) expect(x).toBeCloseTo(right, 5)
  }
})
test('bet.one-column: every bet on a phone begins on the same line, with its word', () => {
  const { others, mine } = layoutFor(PHONE, ['a', 'b', 'c', 'd'])
  for (const seat of [...Object.values(others), mine]) {
    expect(seat.bet.x).toBeCloseTo(mine.bet.x, 5)
    expect(seat.word.x).toBeCloseTo(mine.bet.x, 5)
  }
})

test('cloth.apart-from-bet-spot: laid out chips and paid chips have different places', () => {
  for (const screen of Object.values(screens))
    for (const people of [
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd']
    ]) {
      const layout = layoutFor(screen, people)
      for (const [place, ground] of [
        ['cloth', layout.mine.cloth],
        ['bet:a', layout.mine.bet]
      ] as const) {
        const box = groundBox(ground)
        expect(
          placeUnder(layout, {
            x: box.x + box.width / 2,
            y: box.y + box.height / 2
          })
        ).toBe(place)
      }
      for (const [i, kind] of KINDS.entries())
        for (const spot of [0, 3, 12, [39, 39, 79][i]]) {
          const laid = chipSpot(layout, { place: 'cloth', kind, spot }, AT_REST)
          const lies = chipSpot(
            layout,
            { place: 'bet:a', kind, spot: 0 },
            AT_REST
          )
          expect(over(laid, lies)).toBeLessThanOrEqual(0)
          expect(over(laid, layout.mine.clothCount)).toBeLessThanOrEqual(0)
          expect(laid.y).toBeGreaterThan(0)
          expect(laid.x + laid.width).toBeLessThan(screen.width)
        }
    }
})

test('chip.off-the-table-never: every card and chip lies wholly on both screens', () => {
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
