// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import * as E from '../src/engine.ts'
import { roomWith } from './exchange-fixture.ts'
import { legacyPage } from './exact-raise-page.ts'

test('later optional maximum nine is blocked, while the exact eight can still be sent', async () => {
  const room = roomWith([2, 5, 32], [4, 18, 8], [0, 4, 8], [8, 7, 10])
  const t = room.t
  const [giver, needs, me] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, giver)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  while (turn() !== giver) act({ k: 'check' })
  act({ k: 'raise', to: 1, c: [0, 0, 1] })
  while (!h.due) act({ k: 'call', c: [0, 0, 1] })
  E.nextCard(t)
  while (turn() !== needs) act({ k: 'check' })
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  expect(turn()).toBe(me)
  expect(room.take(me, { t: 'swap', with: giver, k: 1 })).toBe(true)
  const p = E.player(t, me)
  t.putAway.push({
    name: 'historical-away',
    has: E.plus(p.has, [0, 0, 9], -1),
    lent: 0
  })
  p.has = [0, 0, 9]
  p.chips = 9
  expect(E.options(t, me)?.max).toBe(9)
  expect(E.raiseCanBeCalled(t, me, p.has)).toBe(false)
  const view = () => ({
    ...room.view(me),
    me,
    was: null,
    deal: false,
    skipIn: {}
  })
  vi.useFakeTimers()
  try {
    const { sent, deliver } = await legacyPage(view())
    const push = () =>
      document.querySelector<HTMLButtonElement>('.keys [data-do=push]')
    expect(push()).toBeNull()
    expect(sent.filter(s => s.t === 'act')).toEqual([])
    t.putAway[0].has = E.plus(t.putAway[0].has, [0, 0, 1])
    p.has = [0, 0, 8]
    p.chips = 8
    expect(E.raiseCanBeCalled(t, me, p.has)).toBe(true)
    deliver(view())
    await vi.advanceTimersByTimeAsync(2000)
    expect(push()?.textContent).toContain('8')
    push()!.click()
    const message = sent.filter(s => s.t === 'act').at(-1)!
    expect(message.move).toEqual({
      k: 'raise',
      to: 8,
      c: [0, 0, 8],
      source: { from: { w0: 8 }, take: { w0: 8 }, generation: 0 }
    })
    expect(room.take(me, message)).toBe(true)
    expect(h.high).toBe(8)
  } finally {
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
