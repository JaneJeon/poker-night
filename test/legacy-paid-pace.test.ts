import type { Chips } from '../src/engine.ts'
import { expect, test } from 'vitest'
import {
  paidAction,
  paidClosingCall,
  paidRefund,
  type PaidPicture
} from '../src/legacy-paid-pace.ts'

// These are the accepted table pictures from the paid-spot refund counterexamples.
// The browser must be able to show each source between the accepted move and its final view.
function picture(useHeap: boolean): PaidPicture {
  return {
    pot: useHeap ? [2, 15, 51] : [2, 8, 49],
    seats: [
      { id: 'c', bet: 63, paid: 87, put: [0, 5, 13] },
      { id: 'a', bet: 100, paid: 124, put: [2, 0, 0] },
      { id: 'b', bet: 63, paid: 87, put: [0, 3, 33] }
    ],
    players: [
      {
        id: 'c',
        chips: useHeap ? 305 : 336,
        has: useHeap ? [5, 5, 5] : [5, 8, 6]
      },
      {
        id: 'a',
        chips: useHeap ? 294 : 335,
        has: useHeap ? [5, 4, 4] : [5, 8, 5]
      },
      { id: 'b', chips: 0, has: [0, 0, 0] }
    ]
  }
}

test.each([true, false])(
  'a %s heap source is distinct from private stacks and the other paid spot',
  useHeap => {
    const before = picture(useHeap)
    const path = paidRefund(before, {
      id: 'a',
      n: 37,
      c: [0, 3, 7],
      swaps: useHeap ? [] : [{ who: 'a', give: [0, 5, 0], get: [1, 0, 0] }],
      exchanges: [
        ...(useHeap
          ? [
              {
                after: 0,
                at: 'heap' as const,
                with: 'pot',
                give: [1, 0, 0] as [number, number, number],
                get: [0, 5, 0] as [number, number, number]
              }
            ]
          : []),
        {
          after: useHeap ? 0 : 1,
          at: 'bet',
          with: 'c',
          give: [0, 1, 0],
          get: [0, 0, 10]
        }
      ]
    })!
    expect(path.map(s => s.exchange)).toEqual([true, true, false])
    expect(path[0].picture.seats[1].put).toEqual([1, 5, 0])
    expect(path[0].picture.players[1].has).toEqual(
      useHeap ? [5, 4, 4] : [6, 3, 5]
    )
    expect(path[1].picture.seats.map(s => s.put)).toEqual([
      [0, 6, 3],
      [1, 4, 10],
      [0, 3, 33]
    ])
    expect(path[1].picture.players).toEqual(path[0].picture.players)
    expect(path[2].picture.seats.map(s => s.put)).toEqual([
      [0, 6, 3],
      [1, 1, 3],
      [0, 3, 33]
    ])
    expect(path[2].picture.players[1].has).toEqual(
      useHeap ? [5, 7, 11] : [6, 6, 12]
    )
    expect(path[2].picture.players[1].chips).toBe(before.players[1].chips + 37)
    expect(path[2].picture.players.filter(p => p.id !== 'a')).toEqual(
      before.players.filter(p => p.id !== 'a')
    )
  }
)

test('a payment returning loose whites uses the accepted paid mix', () => {
  const before: PaidPicture = {
    pot: [0, 0, 19],
    seats: [
      { id: 'a', bet: 4, paid: 9, put: [0, 0, 4] },
      { id: 'b', bet: 0, paid: 5, put: [0, 0, 0] }
    ],
    players: [
      { id: 'a', has: [4, 8, 11], chips: 291 },
      { id: 'b', has: [4, 8, 15], chips: 295 }
    ]
  }
  const did = {
    id: 'b',
    bet: 4,
    c: [0, 1, 0] as [number, number, number],
    back: [0, 0, 6] as [number, number, number],
    put: [0, 0, 4] as [number, number, number]
  }
  const next = paidAction(before, did)!
  expect(next.pot).toEqual([0, 1, 13])
  expect(next.seats.map(s => s.put)).toEqual([
    [0, 0, 4],
    [0, 0, 4]
  ])
  expect(next.players[1]).toEqual({ id: 'b', has: [4, 7, 21], chips: 291 })
  expect(paidAction(before, { ...did, put: undefined })).toBeNull()
  expect(
    paidAction(
      {
        ...before,
        seats: [{ ...before.seats[0], put: [0, 0, 0] }, before.seats[1]]
      },
      did
    )
  ).toBeNull()
})

test('only the named settled spot joins the heap before a refund', () => {
  const before: PaidPicture = {
    pot: [0, 2, 25],
    seats: [
      { id: 'a', bet: 28, paid: 29, put: [0, 2, 8] },
      { id: 'b', bet: 9, paid: 10, put: [0, 0, 9] }
    ],
    players: [
      { id: 'a', has: [0, 0, 1], chips: 1 },
      { id: 'b', has: [0, 0, 0], chips: 0 }
    ]
  }
  const back = {
    id: 'a',
    n: 19,
    c: [0, 1, 9] as [number, number, number],
    swaps: [],
    gathered: [{ id: 'b', c: [0, 0, 9] as [number, number, number] }],
    exchanges: [
      {
        after: 0,
        at: 'heap' as const,
        with: 'pot',
        give: [0, 1, 0] as [number, number, number],
        get: [0, 0, 10] as [number, number, number]
      }
    ]
  }
  expect(paidRefund(before, { ...back, gathered: [] })).toBeNull()
  const steps = paidRefund(before, back)!
  expect(steps.map(s => s.exchange)).toEqual([false, true, false])
  expect(steps[0].picture.seats).toEqual([
    before.seats[0],
    { ...before.seats[1], bet: 0, put: [0, 0, 0] }
  ])
  expect(steps[0].picture.pot).toEqual(before.pot)
  expect(steps[1].picture.seats[0].put).toEqual([0, 1, 18])
  expect(steps[2].picture.seats[0].put).toEqual([0, 0, 9])
  expect(steps[2].picture.pot).toEqual([0, 1, 16])
  expect(steps[2].picture.players[0]).toEqual({
    id: 'a',
    has: [0, 1, 10],
    chips: 20
  })
  expect(steps[2].picture.players[1]).toEqual(before.players[1])
})

test('the gross return and the owner’s small change are one net refund', () => {
  const before: PaidPicture = {
    pot: [0, 2, 25],
    seats: [
      { id: 'a', bet: 28, paid: 29, put: [0, 2, 8] },
      { id: 'b', bet: 9, paid: 10, put: [0, 0, 9] }
    ],
    players: [
      { id: 'a', has: [0, 0, 1], chips: 1 },
      { id: 'b', has: [0, 0, 0], chips: 0 }
    ]
  }
  const steps = paidRefund(before, {
    id: 'a',
    n: 19,
    c: [0, 2, 0],
    change: [0, 0, 1],
    swaps: []
  })!
  expect(steps).toHaveLength(1)
  expect(steps[0].exchange).toBe(true)
  expect(steps[0].picture.pot).toEqual([0, 0, 26])
  expect(steps[0].picture.seats).toEqual([
    { id: 'a', bet: 9, paid: 10, put: [0, 0, 9] },
    before.seats[1]
  ])
  expect(steps[0].picture.players).toEqual([
    { id: 'a', chips: 20, has: [0, 2, 0] },
    before.players[1]
  ])
})

test('an authoritative unknown refund source never supplies a guessed path', () => {
  const before = picture(true)
  expect(
    paidRefund(before, {
      id: 'a',
      n: 50,
      c: [1, 0, 0],
      swaps: [],
      sourceUnknown: true
    })
  ).toBeNull()
})

test('the accepted old nine-white raise closes with actual heap change and an exact call', () => {
  const before: PaidPicture = {
    pot: [0, 0, 41],
    seats: [
      { id: 'p807', bet: 9, paid: 11, put: [0, 0, 9] },
      { id: 'p808', bet: 6, paid: 8, put: [0, 0, 6] },
      { id: 'p803', bet: 9, paid: 11, put: [0, 0, 9] },
      { id: 'p806', bet: 9, paid: 11, put: [0, 0, 9] }
    ],
    players: [
      { id: 'p803', has: [0, 3, 7], chips: 37 },
      { id: 'p806', has: [8, 6, 9], chips: 469 },
      { id: 'p807', has: [2, 7, 1], chips: 171 },
      { id: 'p808', has: [4, 18, 0], chips: 380 }
    ]
  }
  const did = {
    id: 'p808',
    bet: 9,
    c: [0, 1, 0] as Chips,
    back: [0, 0, 7] as Chips,
    put: [0, 0, 9] as Chips,
    closing: {
      gathered: ['p807', 'p803', 'p806'].map(id => ({
        id,
        c: [0, 0, 9] as Chips
      })),
      exchange: { give: [0, 1, 0] as Chips, get: [0, 0, 10] as Chips },
      payment: [0, 0, 3] as Chips,
      put: [0, 0, 9] as Chips
    }
  }
  const path = paidClosingCall(before, did)!
  expect(path.map(step => [step.exchange, !!step.payment])).toEqual([
    [false, false],
    [true, false],
    [false, true],
    [false, false]
  ])
  expect(path.map(step => step.picture.pot)).toEqual([
    [0, 0, 41],
    [0, 1, 31],
    [0, 1, 34],
    [0, 1, 34]
  ])
  expect(path.map(step => step.picture.seats.map(s => s.bet))).toEqual([
    [0, 6, 0, 0],
    [0, 6, 0, 0],
    [0, 9, 0, 0],
    [0, 0, 0, 0]
  ])
  expect(path.map(step => step.picture.players[3])).toEqual([
    before.players[3],
    { id: 'p808', has: [4, 17, 10], chips: 380 },
    { id: 'p808', has: [4, 17, 7], chips: 377 },
    { id: 'p808', has: [4, 17, 7], chips: 377 }
  ])
  expect(
    path.every(step =>
      step.picture.players.slice(0, 3).every((p, i) => p === before.players[i])
    )
  ).toBe(true)
  expect(path[3].picture.seats.map(s => s.paid)).toEqual([11, 11, 11, 11])
  expect(paidAction(before, did)).toBeNull()
  expect(
    paidClosingCall(before, {
      ...did,
      closing: { ...did.closing, gathered: [] }
    })
  ).toBeNull()
  expect(
    paidClosingCall(
      {
        ...before,
        seats: [
          { ...before.seats[0], put: [0, 0, 0] },
          ...before.seats.slice(1)
        ]
      },
      did
    )
  ).toBeNull()
})
