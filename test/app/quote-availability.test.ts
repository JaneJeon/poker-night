import { expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { createTable, type PlayedTable } from '../../src/app/state/play.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { take } from '../../src/app/things/hand.ts'
import { chipsIn, count } from '../../src/app/things/thing.ts'
import { offeredAt, targetAtPlace } from '../../src/app/state/target.ts'
import { comingBack, landings } from '../../src/app/signs/landings.ts'
import { dropButton } from '../../src/app/signs/buttons.ts'
import { dropChips } from '../../src/app/touch/drop.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import type { Say } from '../../src/app/talk/talk.ts'
import { roomWith } from '../exchange-fixture.ts'
import { paidHeapRoom } from '../heap-exchange-fixture.ts'
import { packed } from '../../src/stack-layout.ts'

function lateSeatAfterUnsafeSwap() {
  const room = roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])
  const t = room.t
  E.deal(t, () => 0, 0, '0', ['0', '1', '2'])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const a = turn()
  E.act(t, a, { k: 'raise', to: 4, c: [0, 0, 4] })
  const b = turn()
  E.act(t, b, { k: 'call', c: [0, 0, 4] })
  const c = turn()
  E.swap(t, a, 2, c)
  E.swap(t, b, 2, c)
  // The earlier writer accepted this red-for-ten-whites trade from the paid heap.
  // The current writer must refuse it, yet still render that saved state safely.
  expect(() => E.swap(t, c, 1, 'pot')).toThrow('none')
  const before = E.total(t)
  const owner = E.player(t, c)
  owner.has = E.plus(E.plus(owner.has, [0, 1, 0], -1), [0, 0, 10])
  owner.chips = E.worth(owner.has)
  owner.columns = packed(owner.has)
  h.pot = E.plus(E.plus(h.pot, [0, 1, 0]), [0, 0, 10], -1)
  expect(E.total(t)).toEqual(before)
  room.take('d', { t: 'sit', name: 'D' })
  return { room, me: room.playerOf.d, other: a }
}
function hold(
  table: PlayedTable,
  me: string,
  place: 'heap' | `stacks:${string}` = 'heap'
) {
  const state = table.store.getState
  const held = chipsIn(state().things, `stacks:${me}`, 'white').slice(0, 10)
  expect(held).toHaveLength(10)
  table.move(take(state().things, held), 0, {
    hand: {
      pointer: 1,
      by: 'mouse',
      grip: { is: 'chips', kind: 'white', stack: 0 },
      start: { x: 0, y: 0 },
      at: { x: 1, y: 1 },
      moved: true
    }
  })
  table.store.setState({ target: targetAtPlace(state(), place) })
  return held
}
function release(
  table: PlayedTable,
  place: 'heap' | `stacks:${string}`,
  asked: Say[]
) {
  const me = table.store.getState().table!.me!
  const ids = table.store.getState().table!.players.map(p => p.id)
  dropChips(
    {
      table,
      layout: () =>
        layoutFor({ width: 1470, height: 800 }, [
          me,
          ...ids.filter(i => i !== me)
        ]),
      say: s => asked.push(s)
    },
    place
  )
}

test('exchange.not-possible-goes-back: late player cannot exchange with an incompletely allocated heap', () => {
  vi.useFakeTimers()
  try {
    const { room, me, other } = lateSeatAfterUnsafeSwap()
    const table = createTable()
    const state = table.store.getState
    const before = room.text()
    expect(E.splitBets(room.t.hand!)).toEqual({
      complete: false,
      left: [0, 1, 1],
      side: {}
    })
    table.hear(saidTo(me, room.t))
    const held = hold(table, me)
    expect(offeredAt(state(), 'heap').does).toBe('nothing')
    expect(landings(state()).some(x => x.place === 'heap')).toBe(false)
    expect(comingBack(state(), 'heap')).toEqual([])
    expect(dropButton(state())).toBeNull()
    const asked: Say[] = []
    release(table, 'heap', asked)
    vi.runAllTimers()
    expect(asked).toEqual([])
    expect(room.text()).toBe(before)
    expect(state().why).toEqual({ why: 'nobody can change it' })
    for (const chip of held)
      expect(state().things.find(c => c.id === chip.id)).toEqual(chip)
    // The same room still allows a change from a real person's stack.
    hold(table, me, `stacks:${other}`)
    expect(dropButton(state())?.exchange).toMatchObject({
      with: other,
      give: [0, 0, 10],
      get: [0, 1, 0]
    })
    release(table, `stacks:${other}`, asked)
    expect(asked).toHaveLength(1)
    expect(room.take('d', { ...asked[0], i: 'other-holder' })).toBe(true)
    expect(E.splitBets(room.t.hand!)).toEqual({
      complete: false,
      left: [0, 1, 1],
      side: {}
    })
    table.stop()
  } finally {
    vi.useRealTimers()
  }
})

for (const seed of [5529, 28824] as const) {
  test(`exchange.from-real-chips: complete paid allocation allows the exact loose remainder (${seed})`, () => {
    vi.useFakeTimers()
    try {
      const { room, token, id } = paidHeapRoom(seed)
      const table = createTable()
      const state = table.store.getState
      const before = E.splitBets(room.t.hand!)
      expect(before.complete).toBe(true)
      table.hear(saidTo(id, room.t))
      hold(table, id)
      expect(dropButton(state())?.exchange).toMatchObject({
        with: 'pot',
        give: [0, 0, 10],
        get: [0, 1, 0]
      })
      expect(comingBack(state(), 'heap')).toHaveLength(1)
      const sent: Say[] = []
      release(table, 'heap', sent)
      expect(sent).toHaveLength(1)
      expect(room.take(token, { ...sent[0], i: 'loose' })).toBe(true)
      expect(E.splitBets(room.t.hand!).side).toEqual(before.side)
      table.hear(saidTo(id, room.t))
      table.confirmExchange()
      vi.runAllTimers()
      for (const [who, mix] of Object.entries(before.side))
        expect(count(chipsIn(state().things, `bet:${who}`))).toEqual(mix)
      table.stop()
    } finally {
      vi.useRealTimers()
    }
  })
}

test('drag.offer-stays-the-same: the exact red was taken from the loose heap while the white stack is held', () => {
  vi.useFakeTimers()
  try {
    const { room } = paidHeapRoom(5529)
    room.take('d', { t: 'sit', name: 'D' })
    const me = room.playerOf.d
    const table = createTable()
    const state = table.store.getState
    table.hear(saidTo(me, room.t))
    hold(table, me)
    expect(dropButton(state())?.exchange?.get).toEqual([0, 1, 0])
    expect(
      room.take('b', {
        t: 'exchange',
        from: 'b',
        seq: room.t.exchanges?.b?.seq ?? 0,
        with: 'pot',
        c: [0, 0, 10],
        back: [0, 1, 0],
        no: room.t.hand!.no,
        i: 'other-took-red'
      })
    ).toBe(true)
    table.hear(saidTo(me, room.t))
    vi.runAllTimers()
    expect(offeredAt(state(), 'heap').does).toBe('nothing')
    expect(comingBack(state(), 'heap')).toEqual([])
    expect(dropButton(state())).toBeNull()
    const saved = room.text()
    const asked: Say[] = []
    release(table, 'heap', asked)
    vi.runAllTimers()
    expect(asked).toEqual([])
    expect(room.text()).toBe(saved)
    expect(count(chipsIn(state().things, `stacks:${me}`))).toEqual([4, 8, 20])
    table.stop()
  } finally {
    vi.useRealTimers()
  }
})

test('exchange cannot be offered to an older server lacking the quote capability', () => {
  vi.useFakeTimers()
  try {
    const { room, id } = paidHeapRoom(5529)
    const table = createTable()
    const old = saidTo(id, room.t)
    delete old.exchangeSeq
    table.hear(old)
    const state = table.store.getState
    const asked: Say[] = []
    hold(table, id)
    expect(dropButton(state())).toBeNull()
    expect(comingBack(state(), 'heap')).toEqual([])
    expect(landings(state()).some(x => x.place === 'heap')).toBe(false)
    release(table, 'heap', asked)
    vi.runAllTimers()
    expect(asked).toEqual([])
    hold(table, id, 'stacks:a')
    expect(dropButton(state())).toBeNull()
    release(table, 'stacks:a', asked)
    expect(asked).toEqual([])
    table.stop()
  } finally {
    vi.useRealTimers()
  }
})
