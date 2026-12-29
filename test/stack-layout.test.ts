import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import {
  addStacks,
  checkedSource,
  chooseStacks,
  packed,
  removeStacks,
  sourceFor,
  stackLayout
} from '../src/stack-layout.ts'

function atBet() {
  const room = new Room()
  const { t } = room
  let seed = 71
  const rng = (n: number) => (seed = (seed * 16807) % 2147483647) % n
  for (const id of ['Ann', 'Ben', 'Cam', 'Dan']) {
    E.sit(t, id, id)
    room.playerOf[id] = id
  }
  E.deal(t, rng, Date.now(), 'Ann')
  for (const s of t.hand!.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const actor = () => t.hand!.seats[t.hand!.turn].id
  while (!t.hand!.due) E.act(t, actor(), { k: 'check' })
  E.nextCard(t)
  while (actor() !== 'Ann') E.act(t, actor(), { k: 'check' })
  return room
}

function request(room: Room, move: E.Move, i = 'bet') {
  const { no, n } = room.t.hand!
  return { t: 'act', i, no, n, move }
}

describe('stack.remade-only-at-deal', () => {
  test('two equal payments leave different places, and a vacant stack keeps its place', () => {
    const left = packed([4, 8, 19])
    for (const [take, w] of [
      [{ w0: 8 }, [2, 9]],
      [{ w1: 8 }, [10, 1]],
      [{ w0: 10 }, [0, 9]]
    ] as const) {
      const c: E.Chips = [0, 0, Object.values(take)[0]]
      const accepted = checkedSource(left, c, sourceFor(left, take))
      expect(accepted).toEqual(take)
      expect(removeStacks(left, accepted!)[2]).toEqual(w)
    }
    expect(addStacks([[4], [8], [0, 9]], [0, 0, 2])[2]).toEqual([1, 10])
    expect(stackLayout([4, 8, 9], [[4], [8], [0, 9]])[2]).toEqual([0, 9])
  })

  test('a chosen source is persisted, another seat pays from its last stack, and the same request counts only once', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    const m = request(room, { k: 'raise', to: 8, c: [0, 0, 8], source })
    expect(room.take('Ann', m)).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([2, 9])
    expect(t.hand!.did?.source).toEqual({ w0: 8 })
    const before = room.text()
    expect(room.take('Ann', m)).toBe(false)
    expect(room.text()).toBe(before)
    const id = t.hand!.seats[t.hand!.turn].id
    E.act(t, id, { k: 'call' })
    expect(E.columnsOf(t, id)[2]).toEqual([10, 1])
    const restored = new Room({ v: room.v, text: room.text(), heard: {} })
    expect(E.columnsOf(restored.t, 'Ann')[2]).toEqual([2, 9])
    expect(
      restored.view(id).players.find(p => p.id === 'Ann')?.columns[2]
    ).toEqual([2, 9])
    expect(() => room.take('Ann', { ...m, i: 'late' })).toThrow('late')
  })

  test('a mixed payment and the remainder counted from another stack keep their exact sources', () => {
    const room = atBet()
    const { t } = room
    const layout = E.columnsOf(t, 'Ann')
    const take = chooseStacks(layout, [0, 1, 12], { w0: 4, r0: 1 })!
    expect(take).toEqual({ w0: 4, w1: 8, r0: 1 })
    E.act(t, 'Ann', {
      k: 'raise',
      to: 22,
      c: [0, 1, 12],
      source: sourceFor(layout, take)
    })
    expect(E.columnsOf(t, 'Ann')).toEqual([[4], [7], [6, 1]])
  })

  test('another player can exchange chips from a tentatively held stack; the stale source is refused even if enough remain', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    expect(
      room.glance('Ann', { t: 'hold', x: [0, 0, 8], source })
    ).toMatchObject({ held: { source: { w0: 8 }, from: { w0: 10 } } })
    E.swap(t, 'Ben', 1, 'Ann')
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([9, 0])
    expect(room.glance('Ann', { t: 'hold', x: [0, 0, 8], source })).toBeNull()
    const before = room.text()
    expect(() =>
      room.take(
        'Ann',
        request(room, { k: 'raise', to: 8, c: [0, 0, 8], source })
      )
    ).toThrow('late')
    expect(room.text()).toBe(before)
  })

  test('a trade of other colours leaves the observed source and its eventual bet valid', () => {
    const room = atBet()
    const t = room.t
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    const message = { t: 'hold', x: [0, 0, 8], source }
    const held = room.glance('Ann', message)
    expect(held).toMatchObject({
      held: { source: { w0: 8 }, from: { w0: 10 } }
    })
    E.swap(t, 'Cam', 0, 'Ann')
    expect(E.player(t, 'Ann').has).toEqual([5, 3, 19])
    expect(room.glance('Ann', message)).toEqual(held)
    expect(
      room.take(
        'Ann',
        request(room, { k: 'raise', to: 8, c: [0, 0, 8], source })
      )
    ).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([2, 9])
  })

  test('an old-room or old-writer layout falls back only for the mismatched colour', () => {
    expect(stackLayout([4, 8, 11], [[4], [8], [2, 9]])).toEqual([
      [4],
      [8],
      [2, 9]
    ])
    expect(stackLayout([4, 7, 9], [[4], [8], [2, 9]])).toEqual([[4], [7], [9]])
    expect(stackLayout([4, 8, 19])).toEqual([[4], [8], [10, 9]])
  })

  test('a legacy writer invalidates its mismatched colour, and the repaired layout survives serialization', () => {
    const room = atBet()
    const p = E.player(room.t, 'Ann')
    p.has = [4, 8, 9]
    p.chips = E.worth(p.has)
    const view = room.view('Ben').players.find(player => player.id === 'Ann')!
    expect(view.columnReset).toEqual([2])
    expect(view.columns).toEqual([[4], [8], [9]])
    const restored = new Room({ v: room.v, text: room.text(), heard: {} })
    expect(
      restored.view('Ben').players.find(player => player.id === 'Ann')
        ?.columnReset
    ).toEqual([])
  })

  test('a legacy serialization breaks the generation even when totals changed back, and stale sources cannot act', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    room.take('Ann', request(room, { k: 'raise', to: 8, c: [0, 0, 8], source }))
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([2, 9])
    // An older writer preserves unknown player fields but does not write the external generation.
    const old = JSON.parse(room.text()) as { stackGeneration?: number }
    delete old.stackGeneration
    const restored = new Room({ v: 12, text: JSON.stringify(old), heard: {} })
    expect(restored.stackGeneration).toBe(12)
    expect(E.player(restored.t, 'Ann').has).toEqual(E.player(t, 'Ann').has)
    expect(E.columnsOf(restored.t, 'Ann')[2]).toEqual([10, 1])
    // The actual red slot is unchanged. Its old generation must still be refused.
    const oldRed = sourceFor(
      E.columnsOf(t, 'Ann'),
      { r0: 1 },
      room.stackGeneration
    )
    const before = restored.text()
    const swap = { t: 'swap', k: 1, with: 'Ben', i: 'old', source: oldRed }
    expect(() => restored.take('Ann', swap)).toThrow('late')
    expect(restored.text()).toBe(before)
    expect(
      restored.take('Ann', {
        ...swap,
        i: 'new',
        source: sourceFor(
          E.columnsOf(restored.t, 'Ann'),
          { r0: 1 },
          restored.stackGeneration
        )
      })
    ).toBe(true)
    const later = new Room({ v: 13, text: restored.text(), heard: {} })
    expect(later.stackGeneration).toBe(12)
    expect(later.view('Ben')).toMatchObject({ stackGeneration: 12 })
    expect(
      later.view('Ben').players.find(p => p.id === 'Ann')?.columnReset
    ).toEqual([])
  })

  test('one quoted exchange uses its exact chosen stack and cannot be replayed', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 10 },
      room.stackGeneration
    )
    const exchange = {
      t: 'exchange',
      i: 'once',
      from: 'Ann',
      seq: 0,
      with: 'Ben',
      c: [0, 0, 10],
      back: [0, 1, 0],
      no: t.hand!.no,
      source
    }
    expect(() =>
      room.take('Ann', {
        ...exchange,
        source: { ...source, generation: room.stackGeneration + 1 }
      })
    ).toThrow('late')
    expect(room.take('Ann', exchange)).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([0, 9])
    expect(room.view('Ann')).toMatchObject({ exchangeSeq: 1 })
    const saved = room.text()
    expect(room.take('Ann', exchange)).toBe(false)
    expect(room.text()).toBe(saved)
  })

  test('a large loan lands in bounded stacks without moving the other colour or an empty place', () => {
    const table = E.newTable()
    E.sit(table, 'a', 'a')
    E.sit(table, 'b', 'b')
    const a = E.player(table, 'a')
    const b = E.player(table, 'b')
    a.has = [4, 8, 40]
    a.chips = E.worth(a.has)
    a.columns = [[4], [8], [0, 10, 10, 10, 10]]
    b.has = [0, 0, 0]
    b.chips = 0
    b.columns = [[], [], []]
    const source = sourceFor(E.columnsOf(table, 'a'), {
      r0: 3,
      w1: 10,
      w2: 10,
      w3: 10
    })
    E.lend(table, 'a', 'b', [0, 3, 30], false, source)
    expect(E.columnsOf(table, 'a')).toEqual([[4], [5], [0, 0, 0, 0, 10]])
    expect(E.columnsOf(table, 'b')).toEqual([[], [3], [10, 10, 10]])
    expect(E.player(table, 'a').has).toEqual([4, 5, 10])
    expect(E.player(table, 'b').has).toEqual([0, 3, 30])
  })
})
