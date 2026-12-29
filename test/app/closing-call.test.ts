import { expect, test, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as E from '../../src/engine.ts'
import { oldRaisedNine } from './later-price-fixture.ts'
import { createTable } from '../../src/app/state/play.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { buttons } from '../../src/app/signs/buttons.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'
import { layOut, letGo, take } from '../../src/app/things/hand.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { onButton } from '../../src/app/words/words.ts'
import { TableContext } from '../../src/app/table/context.ts'
import { WordsContext } from '../../src/app/table/words.ts'
import { Buttons } from '../../src/app/table/Buttons.tsx'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'

test('an older accepted last call shows the actual exchange and return before the player commits', () => {
  vi.useFakeTimers()
  try {
    const { loaded, giver, needs, first } = oldRaisedNine()
    const t = loaded.t
    const h = t.hand!
    for (const id of [first, giver])
      expect(
        loaded.take(id, {
          t: 'act',
          move: { k: 'call', c: [0, 0, 9] },
          no: h.no,
          n: h.n
        })
      ).toBe(true)
    const game = createTable()
    const state = game.store.getState
    const view = saidTo(needs, t)
    expect(view.pay).toMatchObject({
      n: 3,
      c: [0, 1, 0],
      back: [0, 0, 7],
      change: null,
      closing: {
        exchange: { give: [0, 1, 0], get: [0, 0, 10] },
        payment: [0, 0, 3]
      }
    })
    // Another generic quote exists, even though no separate ordinary change can fund this call.
    expect(view.changes[0]).toMatchObject({ give: [1, 0, 0], get: [0, 5, 0] })
    game.hear(view)
    const main = () => buttons(state()).find(b => b.side === 'middle')
    const call = main()!
    expect(call).toMatchObject({
      is: 'call',
      n: 3,
      closing: { give: [0, 1, 0], get: [0, 0, 10], back: [0, 0, 7] },
      says: { t: 'act', move: { k: 'call', c: [0, 1, 0] } }
    })
    expect(onButton(en, call, name => name)).toBe('Call 3')
    expect(en.closingPile).toBe('Pile exchange')
    expect(en.closingBack(7)).toBe('You get 7 back')
    expect(ko.closingPile).toBe('판돈에서 바꾸기')
    expect(ko.closingBack(7)).toBe('7개 거슬러 받아요')
    for (const words of [en, ko]) {
      const layout = layoutFor({ width: 402, height: 681 }, seatedAround(view))
      // Server rendering uses Zustand's initial snapshot; use the actual
      // settled view for this read-only render.
      const rendered = {
        ...game,
        store: { ...game.store, getInitialState: game.store.getState }
      }
      const html = renderToStaticMarkup(
        createElement(
          WordsContext.Provider,
          { value: words },
          createElement(
            TableContext.Provider,
            { value: { table: rendered, layout } },
            createElement(Buttons, { say: async () => {} })
          )
        )
      )
      expect(html).toContain('closing-call-words')
      const actual = [
        ...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)
      ].find(match => match[1].includes('closing-call-words'))![1]
      expect(actual).toContain(onButton(words, call, name => name))
      expect(actual).toContain(words.closingPile)
      expect(actual).toContain(words.closingBack(7))
      expect(actual.match(/class="chip-example"/g)).toHaveLength(2)
      expect(actual).toContain('>10<')
    }
    expect(outlines(view, state().things).some(o => o.place === 'cloth')).toBe(
      false
    )
    const red = chipsIn(state().things, `stacks:${needs}`, 'red').at(-1)!
    game.move(layOut(take(state().things, [red])), 0)
    expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 1, 0])
    expect(main()).toMatchObject({
      is: 'raise',
      n: 16,
      says: { move: { k: 'raise', to: 16, c: [0, 1, 0] } }
    })
    expect(main()?.closing).toBeUndefined()
    game.move(
      letGo(take(state().things, chipsIn(state().things, 'cloth')), needs),
      0
    )
    expect(main()).toMatchObject({ is: 'call', n: 3, closing: call.closing })
    const action = main()!.says
    if (action.t !== 'act') throw Error('expected a call')
    const total = E.total(t)
    const before = loaded.text()
    expect(loaded.take(needs, { ...action, i: 'closing-three' })).toBe(true)
    expect(loaded.text()).not.toBe(before)
    expect(h.over?.got).toEqual({ [h.over!.win]: [0, 1, 34] })
    expect(E.stacks(t, needs)).toEqual([4, 17, 7])
    expect(E.total(t)).toEqual(total)
    game.stop()
  } finally {
    vi.useRealTimers()
  }
})
