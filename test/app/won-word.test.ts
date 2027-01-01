import { expect, test } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { written } from '../../src/app/table/written.ts'
import { chipsIn } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { evening } from './evening.ts'

test('word.stands-by-its-thing: even a compact phone has room for the winner’s amount', () => {
  const screen = { width: 320, height: 568 }
  for (const { seed, people, hand, amount } of [
    { seed: 1, people: 4, hand: 1, amount: 10 },
    { seed: 3, people: 4, hand: 4, amount: 915 },
    { seed: 1, people: 3, hand: 1, amount: 69 },
    { seed: 435, people: 3, hand: 7, amount: 94 }
  ]) {
    const moment = [...evening({ seed, people, hands: 8 })]
      .map(m => m('p0'))
      .find(s => s.hand?.no === hand && s.hand.over?.gain.p1 === amount)!
    expect(moment.hand!.over!.gain.p1).toBe(amount)
    for (const collected of [false, true]) {
      const said = structuredClone(moment)
      if (collected) said.hand!.over!.stacked = ['p1']
      const table = createTable()
      table.hear(said, false)
      const state = table.store.getState()
      table.stop()
      const layout = layoutFor(
        screen,
        said.players.map(p => p.id)
      )
      for (const words of [en, ko]) {
        const label = written({
          layout,
          table: said,
          things: state.things,
          hand: state.hand,
          target: state.target,
          quiet: false,
          words,
          landed: place => chipsIn(state.things, place)
        }).find(w => w.key === 'won p1')!
        expect(label.text).toContain(String(amount))
        expect(label.size).toBeGreaterThanOrEqual(12)
        const lines = label.text.split('\n').length
        const high = label.size * (0.8 + (lines - 1) * 1.12)
        const y = label.y + (label.height - high) / 2
        for (const thing of state.things.filter(t => t.place !== 'case')) {
          const spot = spotOf(layout, thing, aroundOf(state, thing))
          const overlap = Math.min(
            Math.min(label.x + label.width, spot.x + spot.width) -
              Math.max(label.x, spot.x),
            Math.min(y + high, spot.y + spot.height) - Math.max(y, spot.y)
          )
          expect(overlap).toBeLessThanOrEqual(1.5)
        }
      }
    }
  }
})
