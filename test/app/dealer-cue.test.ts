import { expect, test } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStore } from 'zustand/vanilla'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { choices } from '../../src/app/signs/choices.ts'
import { Room } from '../../src/room.ts'
import { createTable } from '../../src/app/state/play.ts'
import type { TableState } from '../../src/app/state/state.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import { TableContext } from '../../src/app/table/context.ts'
import { Labels } from '../../src/app/table/Labels.tsx'
import { WordsContext } from '../../src/app/table/words.ts'
import { written } from '../../src/app/table/written.ts'
import type { Said } from '../../src/app/things/said.ts'
import { chipsIn, worthOf } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import type { Words } from '../../src/app/words/words.ts'

const PHONE = { width: 402, height: 681 }
const LAPTOP = { width: 1470, height: 800 }
const heard = (said: Said, names: string[]): TableState => {
  const table = createTable()
  const players = said.players.map((p, i) => ({ ...p, name: names[i] }))
  table.hear({ ...said, players })
  const state = table.store.getState()
  table.stop()
  return state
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
          const nameBox = layoutFor(screen, seatedAround(state.table)).seats[
            dealer
          ].name
          expect(texts.filter(w => w.look === 'lit')).toEqual([
            expect.objectContaining({
              key: `name ${dealer}`,
              text: name === ann ? youDeal : ann,
              x: nameBox.x,
              y: nameBox.y
            })
          ])
          expect(texts.some(w => w.text === yourTurn)).toBe(false)
          if (screen === PHONE) {
            const html = renderedLabels(state, language)
            expect(html).toMatch(
              new RegExp(
                `<span[^>]*class="label lit"[^>]*>${name === ann ? youDeal : ann}</span>`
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
