import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { Room } from '../../src/room.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, type Point } from '../../src/app/layout/spot.ts'
import { createTable } from '../../src/app/state/play.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { stackFromTop } from '../../src/app/things/hand.ts'
import { chipsIn, type Kind } from '../../src/app/things/thing.ts'
import { createTouch, type Pointer } from '../../src/app/touch/touch.ts'

function scene(width: number, height: number) {
  const room = new Room()
  for (const id of ['0', '1', '2']) {
    E.sit(room.t, id, id)
    room.playerOf[id] = id
  }
  const table = createTable()
  const view = room.view('0')
  if (!('deal' in view)) throw Error('expected an active table')
  table.hear(view)
  const layout = layoutFor({ width, height }, ['0', '1', '2', 'free:3'])
  const state = table.store.getState
  const touch = createTouch({ table, layout: () => layout, say: () => {} })
  const at = (point: Point, by: Pointer['by'] = 'mouse'): Pointer => ({
    ...point,
    by,
    id: 1
  })
  const place = 'stacks:0'
  const position = (kind: Kind, stack: number, bottom: boolean) => {
    const spot = bottom
      ? stack * 10
      : stackFromTop(state().things, '0', kind, stack)[0].spot
    const box = chipSpot(
      layout,
      { kind, place, spot },
      {
        ...aroundOf(state(), null),
        parted: null
      }
    )
    return {
      x: box.x + box.width / 2,
      y: bottom ? box.y + box.height - 4 : box.y + box.height * 0.45
    }
  }
  const held = () => chipsIn(state().things, 'fingers')
  return { table, state, touch, layout, at, position, held }
}

for (const [width, height] of [
  [1470, 800],
  [402, 681]
]) {
  test(`a full mouse grip stays under the same point after it parts at ${width}×${height}`, () => {
    vi.useFakeTimers()
    try {
      const game = scene(width, height)
      const before = stackFromTop(game.state().things, '0', 'white', 0)
      const p = game.at(game.position('white', 0, true))
      if (width === 1470) {
        expect(p.x).toBeCloseTo(1036.5384615384617)
        expect(p.y).toBeCloseTo(690.5054945054945)
      }
      game.touch.move(p)
      const pointed = { kind: 'white', stack: 0, n: 10, from: 0 }
      expect(game.state().pointed).toEqual(pointed)
      game.touch.move(p)
      expect(game.state().pointed).toEqual(pointed)
      expect(game.touch.down(p)).toBe(true)
      game.touch.move({ ...p, y: p.y - 176 })
      expect(
        game
          .held()
          .map(c => c.id)
          .sort()
      ).toEqual(before.map(c => c.id).sort())
      game.table.stop()
    } finally {
      vi.useRealTimers()
    }
  })
}

test('mouse changing columns or leaving the original footprint never takes the old group', () => {
  vi.useFakeTimers()
  try {
    const game = scene(1470, 800)
    const first = game.at(game.position('white', 0, true))
    game.touch.move(first)
    expect(game.state().pointed?.n).toBe(10)
    const next = game.at(game.position('red', 0, false))
    game.touch.move(next)
    expect(game.state().pointed).toMatchObject({ kind: 'red', stack: 0, n: 1 })
    expect(game.touch.down(next)).toBe(true)
    game.touch.move({ ...next, y: next.y - 50 })
    expect(game.held()).toHaveLength(1)
    expect(game.held()[0].kind).toBe('red')
    game.touch.cancel(next.id)
    game.touch.move(first)
    expect(game.state().pointed?.n).toBe(10)
    const outside = { ...first, y: game.layout.mine.stacks.floor + 4 }
    game.touch.move(outside)
    expect(game.state().pointed).toBeNull()
    expect(game.touch.down(outside)).toBe(false)
    expect(game.held()).toHaveLength(0)
    game.table.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('a deck over the point still wins the hit rather than the stock behind it', () => {
  vi.useFakeTimers()
  try {
    const game = scene(1470, 800)
    const point = game.at(game.position('white', 0, true))
    game.touch.move(point)
    expect(game.state().pointed?.n).toBe(10)
    const dealer = game.state().table!.dealer!
    // Cover the pointed location with the actual deck, which cannot be dealt
    // on this table. The underlying original white footprint is no authority.
    const deck = game.layout.seats[dealer].deck
    deck.x = point.x - 10
    deck.y = point.y - 10
    expect(game.touch.down(point)).toBe(false)
    expect(game.held()).toHaveLength(0)
    game.table.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('a finger still takes one then deepens from its original stack', () => {
  vi.useFakeTimers()
  try {
    const game = scene(402, 681)
    const p = game.at(game.position('white', 0, false), 'finger')
    expect(game.touch.down(p)).toBe(true)
    expect(game.held()).toHaveLength(1)
    game.touch.move({ ...p, y: p.y + 12 })
    expect(game.held()).toHaveLength(2)
    expect(game.held().every(c => c.kind === 'white')).toBe(true)
    game.table.stop()
  } finally {
    vi.useRealTimers()
  }
})
