import { blockedCommitment } from '../../src/app/signs/commitment.ts'
import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { roomWith } from '../exchange-fixture.ts'
import { dropButton } from '../../src/app/signs/buttons.ts'
import { landings } from '../../src/app/signs/landings.ts'
import { createTable } from '../../src/app/state/play.ts'
import { targetAtPlace } from '../../src/app/state/target.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { stackFromTop, take } from '../../src/app/things/hand.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'
import { dropChips } from '../../src/app/touch/drop.ts'
import type { Say } from '../../src/app/talk/talk.ts'
import { en } from '../../src/app/words/en.ts'
import { ko } from '../../src/app/words/ko.ts'
import { whyNot } from '../../src/app/words/words.ts'

/** A real late-player loan can remove the only ten whites that an accepted call needs. */
function beforeLoan(raised = true) {
  const room = roomWith([0, 0, 13], [4, 8, 10], E.NONE, [4, 8, 10])
  const t = room.t
  const [a, b, c, d] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, a, [a, b])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  act({ k: 'raise', to: 3, c: [0, 0, 3] })
  act({ k: 'call', c: [0, 0, 3] })
  E.nextCard(t)
  while (turn() !== b) act({ k: 'check' })
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  if (raised) act({ k: 'raise', to: 9, c: [0, 0, 9] })
  return { room, t, h, a, b, c, d, act }
}

function atTable(t: E.Table, d: string, c: string) {
  const game = createTable()
  const state = game.store.getState
  game.hear(saidTo(d, t))
  const sent: Say[] = []
  const place = `stacks:${c}` as const
  function hold(n: number) {
    const selected = stackFromTop(state().things, d, 'white', 0).slice(0, n)
    expect(selected).toHaveLength(n)
    const point = { x: 0, y: 0 }
    game.store.setState({
      things: take(state().things, selected),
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
    return selected
  }
  const drop = () =>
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
  const own = () =>
    chipsIn(state().things, `stacks:${d}`, 'white')
      .map(c => ({ id: c.id, spot: c.spot }))
      .sort((a, b) => a.spot - b.spot)
  return { game, state, sent, place, hold, drop, own }
}

test('the invalid five-white loan returns the same chips; deliberately lending ten preserves the call', () => {
  vi.useFakeTimers()
  try {
    const { room, t, h, b, c, d, act } = beforeLoan()
    const g = atTable(t, d, c)
    const before = room.text()
    const owned = g.own()
    g.hold(5)
    expect(dropButton(g.state())).toBeNull()
    const reason = blockedCommitment(g.state())!
    expect(reason).toEqual({ why: 'loan leaves call' })
    expect(whyNot(en, reason, name => name)).toBe(
      'That would leave a call without change'
    )
    expect(whyNot(ko, reason, name => name)).toBe(
      '이대로 빌려주면 콜할 때 바꿀 칩이 부족해요'
    )
    expect(landings(g.state()).some(l => l.place === g.place)).toBe(false)
    g.drop()
    expect(g.sent).toEqual([])
    expect(g.own()).toEqual(owned)
    expect(room.text()).toBe(before)
    g.hold(10)
    expect(blockedCommitment(g.state())).toBeNull()
    expect(dropButton(g.state())).toMatchObject({ is: 'lend', n: 10 })
    g.drop()
    expect(g.sent).toHaveLength(1)
    expect(g.sent[0]).toMatchObject({ t: 'lend', to: c, c: [0, 0, 10] })
    expect(room.take(d, { ...g.sent[0], i: 'ten' })).toBe(true)
    expect(room.take(b, { t: 'swap', with: c, k: 1 })).toBe(true)
    expect(act({ k: 'call', c: [0, 0, 3] })).toBe(true)
    expect(h.due).toBe(true)
    g.game.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('the same deliberate five-white loan is legal after the remaining obligation ends', () => {
  vi.useFakeTimers()
  try {
    const { room, t, c, d, act } = beforeLoan()
    expect(act({ k: 'fold' })).toBe(true)
    const g = atTable(t, d, c)
    g.hold(5)
    expect(blockedCommitment(g.state())).toBeNull()
    expect(dropButton(g.state())).toMatchObject({ is: 'lend', n: 5 })
    g.drop()
    expect(g.sent[0]).toMatchObject({ t: 'lend', to: c, c: [0, 0, 5] })
    expect(room.take(d, { ...g.sent[0], i: 'five-after' })).toBe(true)
    expect(E.player(t, c).has).toEqual([0, 0, 5])
    g.game.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('a loan already offered before another player raises returns its chips and reads the server refusal', () => {
  vi.useFakeTimers()
  try {
    const { room, t, c, d, act } = beforeLoan(false)
    const g = atTable(t, d, c)
    const owned = g.own()
    g.hold(5)
    expect(dropButton(g.state())).toMatchObject({ is: 'lend', n: 5 })
    // A's accepted raise changes the table while the lender still sees the old view.
    expect(act({ k: 'raise', to: 9, c: [0, 0, 9] })).toBe(true)
    const before = room.text()
    g.drop()
    expect(g.sent[0]).toMatchObject({ t: 'lend', to: c, c: [0, 0, 5] })
    expect(() => room.take(d, { ...g.sent[0], i: 'late-five' })).toThrow(
      'loanchange'
    )
    expect(room.text()).toBe(before)
    g.game.refuse(false, 'loanchange')
    expect(g.state().why).toEqual({ why: 'loan leaves call' })
    expect(g.own()).toEqual(owned)
    expect(count(chipsIn(g.state().things, `stacks:${c}`))).toEqual([0, 0, 0])
    g.game.stop()
  } finally {
    vi.useRealTimers()
  }
})
