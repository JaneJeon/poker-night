import { describe, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import {
  chooseExchangeStacks,
  recipientAvoid,
  sourceFor,
  packed
} from '../src/stack-layout.ts'
import { Room } from '../src/room.ts'
import { atBet, request } from './stack-layout-fixture.ts'

describe('exchange.untouched-stacks', () => {
  test('an exchange can take untouched columns first, never a different amount', () => {
    const two: import('../src/stack-layout.ts').StackLayout = [
      [4],
      [8],
      [10, 9]
    ]
    const three: import('../src/stack-layout.ts').StackLayout = [
      [4],
      [8],
      [10, 10, 9]
    ]
    const c: E.Chips = [0, 0, 10]
    expect(chooseExchangeStacks(two, c, { w1: 8 })).toEqual({ w0: 10 })
    // The other column has only nine, so one from the selected place is genuinely needed.
    expect(chooseExchangeStacks(two, c, { w0: 8 })).toEqual({ w1: 9, w0: 1 })
    expect(chooseExchangeStacks(three, c, { w0: 8 })).toEqual({ w2: 9, w1: 1 })
    expect(chooseExchangeStacks(three, c, { w1: 8 })).toEqual({ w2: 9, w0: 1 })
    expect(chooseExchangeStacks(two, c)).toEqual({ w1: 9, w0: 1 })
  })

  test('a stale or malformed preference is ignored, including a missed gesture, changed hand, or version', () => {
    const room = atBet()
    const { t } = room
    const layout = E.columnsOf(t, 'Ann')
    const hint = {
      ...sourceFor(layout, { w1: 8 }, room.stackGeneration),
      no: t.hand!.no,
      n: t.hand!.n,
      v: t.v,
      atNews: t.news?.n ?? 0
    }
    const validate = (value: unknown) =>
      recipientAvoid(
        layout,
        value,
        room.stackGeneration,
        t.hand!.no,
        t.hand!.n,
        t.v,
        t.news?.n ?? 0
      )
    expect(validate(hint)).toEqual({ w1: 8 })
    const bad = [
      undefined,
      null,
      'w1',
      { ...hint, generation: -1 },
      { ...hint, no: hint.no - 1 },
      { ...hint, n: hint.n - 1 },
      { ...hint, v: hint.v + 1 },
      { ...hint, atNews: undefined },
      { ...hint, atNews: hint.atNews - 1 },
      { ...hint, from: { w1: 8 } },
      { ...hint, take: { w9: 8 } },
      { ...hint, take: { w1: -1 } }
    ]
    for (const value of bad) {
      expect(validate(value)).toBeUndefined()
      const candidate = atBet()
      expect(
        candidate.take('Ben', {
          t: 'exchange',
          i: 'fallback',
          from: 'Ben',
          seq: 0,
          with: 'Ann',
          c: [0, 1, 0],
          back: [0, 0, 10],
          no: candidate.t.hand!.no,
          recipientHold: value
        })
      ).toBe(true)
      expect(E.columnsOf(candidate.t, 'Ann')[2]).toEqual([9, 0])
      expect(candidate.t.news?.recipientSource).toEqual({ w1: 9, w0: 1 })
    }
    const quote = {
      t: 'exchange',
      i: 'fallback',
      from: 'Ben',
      seq: 0,
      with: 'Ann',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: t.hand!.no,
      recipientHold: { ...hint, n: hint.n - 1 }
    }
    expect(room.take('Ben', quote)).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([9, 0])
    expect(t.news?.recipientSource).toEqual({ w1: 9, w0: 1 })
  })

  test('a verified second-stack lift survives the exchange and can still pay its bet', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w1: 8 },
      room.stackGeneration
    )
    const hint = {
      ...source,
      no: t.hand!.no,
      n: t.hand!.n,
      atNews: t.news?.n ?? 0
    }
    const move = {
      t: 'exchange',
      i: 'white-change',
      from: 'Ben',
      seq: 0,
      with: 'Ann',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: t.hand!.no,
      recipientHold: hint,
      source: sourceFor(E.columnsOf(t, 'Ben'), { r0: 1 }, room.stackGeneration)
    }
    const before = room.text()
    expect(() => room.take('Ben', { ...move, back: [0, 0, 11] })).toThrow('bad')
    expect(room.text()).toBe(before)
    expect(room.take('Ben', move)).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([0, 9])
    expect(t.news?.recipientSource).toEqual({ w0: 10 })
    expect(E.player(t, 'Ann').has).toEqual([4, 9, 9])
    expect(E.player(t, 'Ben').has).toEqual([4, 7, 29])
    expect(
      room.take(
        'Ann',
        request(room, { k: 'raise', to: 8, c: [0, 0, 8], source })
      )
    ).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([0, 1])
  })

  test('if the held column is actually needed, the exchange pays and the old choice is refused', () => {
    const room = atBet()
    const { t } = room
    const source = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    const hint = {
      ...source,
      no: t.hand!.no,
      n: t.hand!.n,
      atNews: t.news?.n ?? 0
    }
    expect(
      room.take('Ben', {
        t: 'exchange',
        i: 'change',
        from: 'Ben',
        seq: 0,
        with: 'Ann',
        c: [0, 1, 0],
        back: [0, 0, 10],
        no: t.hand!.no,
        recipientHold: hint
      })
    ).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([9, 0])
    expect(t.news?.recipientSource).toEqual({ w1: 9, w0: 1 })
    const paid = room.text()
    expect(() =>
      room.take(
        'Ann',
        request(room, { k: 'raise', to: 8, c: [0, 0, 8], source })
      )
    ).toThrow('late')
    expect(room.text()).toBe(paid)
  })

  test('a preference in another colour does not change money or the held source', () => {
    const room = atBet()
    const { t } = room
    const held = sourceFor(
      E.columnsOf(t, 'Ann'),
      { w0: 8 },
      room.stackGeneration
    )
    expect(
      room.take('Cam', {
        t: 'exchange',
        i: 'change',
        from: 'Cam',
        seq: 0,
        with: 'Ann',
        c: [1, 0, 0],
        back: [0, 5, 0],
        no: t.hand!.no,
        recipientHold: {
          ...held,
          no: t.hand!.no,
          n: t.hand!.n,
          atNews: t.news?.n ?? 0
        }
      })
    ).toBe(true)
    expect(t.news?.recipientSource).toEqual({ r0: 5 })
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([10, 9])
    expect(
      room.take(
        'Ann',
        request(room, { k: 'raise', to: 8, c: [0, 0, 8], source: held })
      )
    ).toBe(true)
    expect(E.columnsOf(t, 'Ann')[2]).toEqual([2, 9])
  })
})

test('restoring the same source count does not revive a delayed hold or choose the old preference', () => {
  const room = atBet()
  const t = room.t
  for (const [id, delta] of [
    ['Ann', 1],
    ['Cam', -1]
  ] as const) {
    const p = E.player(t, id)
    p.has = E.plus(p.has, [0, 0, 1], delta)
    p.chips = E.worth(p.has)
    p.columns = packed(p.has)
  }
  const source = sourceFor(
    E.columnsOf(t, 'Ann'),
    { w1: 8 },
    room.stackGeneration
  )
  const { no, n } = t.hand!
  const atNews = t.news?.n ?? 0
  const message = { t: 'hold', x: [0, 0, 8], source, no, n, v: t.v, atNews }
  expect(room.glance('Ann', message)).toMatchObject({
    held: { source: { w1: 8 }, atNews }
  })
  E.swap(t, 'Cam', 1, 'Ann')
  expect(E.columnsOf(t, 'Ann')[2]).toEqual([10, 0])
  E.swap(t, 'Cam', 2, 'Ann')
  expect(E.columnsOf(t, 'Ann')[2]).toEqual([10, 10])
  expect(t.hand).toMatchObject({ no, n })
  expect(t.v).toBe(message.v)
  expect(room.glance('Ann', message)).toBeNull()
  expect(room.glance('Ann', { ...message, atNews: undefined })).toBeNull()
  expect(room.glance('Ann', { ...message, atNews: t.news!.n })).toMatchObject({
    held: { source: { w1: 8 }, atNews: t.news!.n }
  })
  const before = room.text()
  const quote = {
    t: 'exchange',
    i: 'after-restoration',
    from: 'Ben',
    seq: 0,
    with: 'Ann',
    c: [0, 1, 0],
    back: [0, 0, 10],
    no,
    recipientHold: { ...source, no, n, v: t.v, atNews }
  }
  const current = new Room({ text: before, v: room.v, heard: room.heard })
  expect(room.take('Ben', quote)).toBe(true)
  expect(
    current.take('Ben', {
      ...quote,
      recipientHold: { ...quote.recipientHold, atNews: current.t.news!.n }
    })
  ).toBe(true)
  expect(t.news?.recipientSource).toEqual({ w1: 10 })
  expect(current.t.news?.recipientSource).toEqual({ w0: 10 })
  expect(t.players.map(p => p.has)).toEqual(current.t.players.map(p => p.has))
})
