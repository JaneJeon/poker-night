import { blockedCommitment } from '../../src/app/signs/commitment.ts'
import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { exactRaiseFixture } from '../exact-raise-fixture.ts'
import { buttons, dropButton } from '../../src/app/signs/buttons.ts'
import { landings } from '../../src/app/signs/landings.ts'
import { createTable } from '../../src/app/state/play.ts'
import { targetAtPlace } from '../../src/app/state/target.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { layOut, letGo, take } from '../../src/app/things/hand.ts'
import {
  chipsIn,
  count,
  KINDS,
  type Things
} from '../../src/app/things/thing.ts'
import { dropChips } from '../../src/app/touch/drop.ts'
import type { Say } from '../../src/app/talk/talk.ts'

function select(things: Things, me: string, chips: E.Chips) {
  return take(
    things,
    KINDS.flatMap((kind, i) =>
      chipsIn(things, `stacks:${me}`, kind)
        .sort((a, b) => b.spot - a.spot)
        .slice(0, chips[i])
    )
  )
}

test('exact raise price: 188 can stay laid out, return to 186 or extend to 200', () => {
  vi.useFakeTimers()
  try {
    const { table, me, room } = exactRaiseFixture()
    const game = createTable()
    const state = game.store.getState
    game.hear(saidTo(me, table))
    const base = room.text()
    const chipMix = (n: number) => E.exact(E.player(table, me).has, n, false)!
    const main = () => buttons(state()).find(b => b.side === 'middle')
    game.move(layOut(select(state().things, me, chipMix(188))), 0)
    expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 18, 8])
    expect(blockedCommitment(state())).toEqual({
      why: 'unmatchable raise',
      n: 188
    })
    expect(main()).toBeUndefined()
    expect(room.text()).toBe(base)
    const staged = state().things
    const whites = chipsIn(staged, 'cloth', 'white').slice(-2)
    game.move(letGo(take(staged, whites), me), 0)
    expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 18, 6])
    expect(blockedCommitment(state())).toBeNull()
    expect(main()).toMatchObject({
      is: 'raise',
      n: 186,
      says: { move: { c: [0, 18, 6] } }
    })

    // Same table, no inferred ceiling: adding chips can make a larger amount payable.
    game.move(layOut(select(state().things, me, [0, 1, 4])), 0)
    expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 19, 10])
    expect(blockedCommitment(state())).toBeNull()
    const action = main()!.says
    if (action.t !== 'act') throw Error('expected a wager')
    expect(action.move).toMatchObject({ k: 'raise', to: 200, c: [0, 19, 10] })
    expect(room.take(me, { ...action, i: 'chosen-200' })).toBe(true)
    expect(table.hand!.high).toBe(200)
    game.stop()
  } finally {
    vi.useRealTimers()
  }
})

for (const n of [186, 188, 200]) {
  test(`exact raise price ${n}: the preview and actual drop agree`, () => {
    vi.useFakeTimers()
    try {
      const { table, me, room } = exactRaiseFixture()
      const game = createTable()
      const state = game.store.getState
      game.hear(saidTo(me, table))
      const mix = E.exact(E.player(table, me).has, n, false)!
      const laid = E.plus(mix, [0, 0, 1], -1)
      game.move(layOut(select(state().things, me, laid)), 0)
      const held = select(state().things, me, [0, 0, 1])
      const point = { x: 0, y: 0 }
      const place = `bet:${me}` as const
      game.store.setState({
        things: held,
        hand: {
          pointer: 1,
          by: 'mouse',
          grip: { is: 'chips', kind: 'white', stack: 0 },
          start: point,
          at: point,
          moved: true
        }
      })
      game.store.setState({ target: targetAtPlace(state(), place) })
      const preview = dropButton(state())
      expect(preview?.n).toBe(n === 188 ? undefined : n)
      expect(landings(state()).some(l => l.place === place)).toBe(n !== 188)
      expect(blockedCommitment(state())?.why).toBe(
        n === 188 ? 'unmatchable raise' : undefined
      )
      const sent: Say[] = []
      const before = room.text()
      dropChips(
        {
          table: game,
          say: say => sent.push(say),
          layout: () => {
            throw Error('explicit drop place')
          }
        },
        place
      )
      if (n === 188) {
        expect(sent).toEqual([])
        expect(room.text()).toBe(before)
        expect(count(chipsIn(state().things, 'cloth'))).toEqual(laid)
        expect(state().why).toEqual({ why: 'unmatchable raise', n: 188 })
      } else {
        expect(sent[0]).toMatchObject({
          t: 'act',
          move: { k: 'raise', to: n, c: mix }
        })
        const act = sent[0]
        if (act.t !== 'act') throw Error('expected a wager')
        expect(room.take(me, { ...act, i: 'drag' })).toBe(true)
        expect(table.hand!.high).toBe(n)
      }
      game.stop()
    } finally {
      vi.useRealTimers()
    }
  })
}

test('a refused raise lifted from the cloth goes back to the cloth', () => {
  vi.useFakeTimers()
  try {
    const { table, me, room } = exactRaiseFixture()
    const game = createTable()
    const state = game.store.getState
    game.hear(saidTo(me, table))
    const mix = E.exact(E.player(table, me).has, 188, false)!
    game.move(layOut(select(state().things, me, mix)), 0)
    const staged = chipsIn(state().things, 'cloth')
    const point = { x: 0, y: 0 }
    const place = `bet:${me}` as const
    game.store.setState({
      things: take(state().things, staged),
      hand: {
        pointer: 1,
        by: 'mouse',
        grip: { is: 'cloth', kind: 'white' },
        start: point,
        at: point,
        moved: true
      }
    })
    game.store.setState({ target: targetAtPlace(state(), place) })
    expect(blockedCommitment(state())).toEqual({
      why: 'unmatchable raise',
      n: 188
    })
    const sent: Say[] = []
    const before = room.text()
    dropChips(
      {
        table: game,
        say: say => sent.push(say),
        layout: () => {
          throw Error('explicit drop place')
        }
      },
      place
    )
    expect(sent).toEqual([])
    expect(room.text()).toBe(before)
    expect(
      chipsIn(state().things, 'cloth')
        .map(c => c.id)
        .sort()
    ).toEqual(staged.map(c => c.id).sort())
    expect(count(chipsIn(state().things, 'cloth'))).toEqual(mix)
    expect(blockedCommitment(state())).toEqual({
      why: 'unmatchable raise',
      n: 188
    })
    game.stop()
  } finally {
    vi.useRealTimers()
  }
})
