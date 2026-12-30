import { expect, test } from 'vitest'
import { layoutFor, type Box } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { createTable } from '../../src/app/state/play.ts'
import { evening } from './evening.ts'

const SCREENS = [
  { width: 1470, height: 800 },
  { width: 1490, height: 1040 }
]

const overlap = (a: Box, b: Box) =>
  Math.min(
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  )

test('across cards have their own place clear of the chips and other seats', () => {
  const moments = [1, 2, 3, 4, 5, 6].flatMap(seed =>
    [...evening({ seed, people: 4, hands: 8 })]
      .map(moment => moment('p0'))
      .filter(said => said.players.length === 4)
  )
  for (const screen of SCREENS) {
    const wrong = new Set<string>()
    for (const said of moments) {
      const table = createTable()
      table.hear(said)
      const state = table.store.getState()
      table.stop()
      const layout = layoutFor(
        screen,
        said.players.map(p => p.id)
      )
      const things = state.things
        .filter(t => t.place !== 'case')
        .map(t => ({
          ...spotOf(layout, t, aroundOf(state, t)),
          place: t.place,
          is: t.is
        }))
      const across = things.filter(
        t => t.is === 'card' && t.place.endsWith(':p2')
      )
      const others = things.filter(
        t => t.is === 'chip' || !t.place.endsWith(':p2')
      )
      for (const card of across)
        for (const other of others)
          if (overlap(card, other) > 1.5)
            wrong.add(`${card.place} overlaps ${other.place}`)
    }
    expect([...wrong]).toEqual([])
  }
})
