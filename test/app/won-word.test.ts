import { expect, test } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { written } from '../../src/app/table/written.ts'
import { chipsIn } from '../../src/app/things/thing.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import * as E from '../../src/engine.ts'
import { dice, evening, NAMES, saidTo } from './evening.ts'

// Three pay 300. The fourth folds after paying 15.
function largeWin() {
  const t = E.newTable()
  NAMES.forEach((name, i) => E.sit(t, 'p' + i, name))
  E.deal(t, dice(1), 0, 'p0')
  const h = t.hand!
  for (const seat of h.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
  for (const to of [4, 10, 285]) {
    E.nextCard(t)
    while (!h.due && !h.over) {
      const id = h.seats[h.turn].id
      if (h.street === 3 && id === 'p3') E.act(t, id, { k: 'fold' })
      else E.act(t, id, h.high ? { k: 'call' } : { k: 'raise', to })
    }
  }
  return saidTo('p0', t)
}

test('word.stands-by-its-thing: even a compact phone has room for the winner’s amount', () => {
  const screen = { width: 320, height: 568 }
  const win = (seed: number, people: number, hand: number) =>
    [...evening({ seed, people, hands: hand })]
      .map(m => m('p0'))
      .find(s => s.hand?.no === hand && s.hand.over)!
  for (const { moment, amount } of [
    { moment: win(1, 4, 1), amount: 10 },
    { moment: largeWin(), amount: 915 },
    { moment: win(1, 3, 1), amount: 69 },
    { moment: win(435, 3, 7), amount: 94 }
  ]) {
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
