import { blockedCommitment } from '../../src/app/signs/commitment.ts'
import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { roomWith } from '../exchange-fixture.ts'
import { beforeThirdRaise, oldRaisedNine } from './later-price-fixture.ts'
import { createTable } from '../../src/app/state/play.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { buttons, dropButton } from '../../src/app/signs/buttons.ts'
import { targetAtPlace } from '../../src/app/state/target.ts'
import {
  chipsIn,
  count,
  KINDS,
  type Things
} from '../../src/app/things/thing.ts'
import { layOut, letGo, take } from '../../src/app/things/hand.ts'
import { dropChips } from '../../src/app/touch/drop.ts'
import { en } from '../../src/app/words/en.ts'
import { whyNot } from '../../src/app/words/words.ts'
import type { Say } from '../../src/app/talk/talk.ts'

function select(things: Things, me: string, mix: E.Chips) {
  return take(
    things,
    KINDS.flatMap((kind, i) =>
      chipsIn(things, `stacks:${me}`, kind)
        .sort((a, b) => b.spot - a.spot)
        .slice(0, mix[i])
    )
  )
}

function stage(game: ReturnType<typeof createTable>, me: string, mix: E.Chips) {
  game.move(layOut(select(game.store.getState().things, me, mix)), 0)
}

test('later round price nine stays editable, while eight and ten can be said', () => {
  vi.useFakeTimers()
  try {
    const { room, t, raiser } = beforeThirdRaise()
    const game = createTable()
    const state = game.store.getState
    game.hear(saidTo(raiser, t))
    const saved = room.text()
    stage(game, raiser, [0, 0, 9])
    const reason = blockedCommitment(state())!
    expect(reason).toEqual({ why: 'unmatchable raise', n: 9 })
    expect(whyNot(en, reason, name => name)).toBe(
      'We can’t make change for every call at 9'
    )
    expect(buttons(state()).some(b => b.is === 'raise')).toBe(false)
    const staged = chipsIn(state().things, 'cloth')
    const point = { x: 0, y: 0 }
    const place = `bet:${raiser}` as const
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
    expect(dropButton(state())).toBeNull()
    const sent: Say[] = []
    dropChips(
      {
        table: game,
        say: action => sent.push(action),
        layout: () => {
          throw Error('explicit place')
        }
      },
      place
    )
    expect(sent).toEqual([])
    expect(
      chipsIn(state().things, 'cloth')
        .map(c => c.id)
        .sort()
    ).toEqual(staged.map(c => c.id).sort())
    game.move(letGo(take(state().things, [staged.at(-1)!]), raiser), 0)
    expect(buttons(state()).find(b => b.is === 'raise')).toMatchObject({ n: 8 })
    game.move(
      letGo(take(state().things, chipsIn(state().things, 'cloth')), raiser),
      0
    )
    stage(game, raiser, [0, 1, 0])
    expect(buttons(state()).find(b => b.is === 'raise')).toMatchObject({
      n: 10
    })
    expect(room.text()).toBe(saved)
    game.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('a saved accepted nine does not allow an optional nineteen that strands a middle caller', () => {
  const { loaded, first } = oldRaisedNine()
  const game = createTable()
  game.hear(saidTo(first, loaded.t))
  stage(game, first, [0, 1, 9])
  expect(blockedCommitment(game.store.getState())).toEqual({
    why: 'unmatchable raise',
    n: 19
  })
  expect(buttons(game.store.getState()).some(b => b.is === 'raise')).toBe(false)
  game.stop()
})

for (const n of [8, 9]) {
  test(`the all-in choice at ${n} uses the same public price check as the staged amount`, () => {
    const { t, raiser } = beforeThirdRaise()
    const p = E.player(t, raiser)
    // A saved table with only the exact small stack left at this place. The
    // surplus has left in a historical reserve, so the total inventory fits.
    const retired = E.plus(p.has, [0, 0, n], -1)
    t.putAway.push({ name: 'historical-away', has: retired, lent: 0 })
    p.has = [0, 0, n]
    p.chips = n
    expect(E.options(t, raiser)?.max).toBe(n)
    expect(E.raiseCanBeCalled(t, raiser, p.has)).toBe(n === 8)
    const game = createTable()
    game.hear(saidTo(raiser, t))
    const state = game.store.getState
    expect(buttons(state()).some(b => b.is === 'all in')).toBe(n === 8)
    stage(game, raiser, [0, 0, n])
    expect(count(chipsIn(state().things, 'cloth'))).toEqual([0, 0, n])
    expect(buttons(state()).some(b => b.is === 'all in')).toBe(n === 8)
    expect(blockedCommitment(state())?.why).toBe(
      n === 9 ? 'unmatchable raise' : undefined
    )
    game.stop()
  })
}

test('later black raises and the capped all-in button remain legal', () => {
  const room = roomWith([2, 0, 10], [1, 0, 10], [2, 2, 10])
  const t = room.t
  E.deal(t, () => 0, 0, '0')
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  while (!h.due) E.act(t, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(t)
  const richest = t.players.reduce((a, b) => (a.chips > b.chips ? a : b))
  while (h.seats[h.turn].id !== richest.id)
    E.act(t, h.seats[h.turn].id, { k: 'check' })
  const o = E.options(t, richest.id)!
  expect(o.max).toBeLessThan(richest.chips)
  const game = createTable()
  game.hear(saidTo(richest.id, t))
  const all = buttons(game.store.getState()).find(b => b.is === 'all in')!
  expect(all.n).toBe(o.max)
  const action = all.says
  if (action.t !== 'act' || action.move.k !== 'raise')
    throw Error('expected capped all-in')
  expect(action.move.c![0]).toBeGreaterThan(0)
  expect(E.raiseCanBeCalled(t, richest.id, action.move.c!)).toBe(true)
  expect(room.take(richest.id, { ...action, i: 'capped-all' })).toBe(true)
  expect(h.high).toBe(o.max)
  game.stop()
})
