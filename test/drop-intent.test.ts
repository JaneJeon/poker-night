import { describe, expect, test } from 'vitest'
import { canDrop, enterDrop, observeDrop } from '../src/drop-intent.ts'

const point = { x: 200, y: 275 }
const fore = { place: 'fore', quote: 'lay out 10' }
const heap = { place: 'pot', quote: 'bet 10' }
const nowhere = { place: null, quote: null }

describe('chip.keeps-entered-offer', () => {
  test('a changed target cannot choose a new commitment when it moves under the hand', () => {
    const began = enterDrop(undefined, fore, point, 12)
    const movedUnder = observeDrop(began, heap, point)
    expect(canDrop(movedUnder)).toBe(false)
    const wobble = enterDrop(movedUnder, heap, { x: 201, y: 275 }, 12)
    expect(canDrop(wobble)).toBe(false)
    const outside = enterDrop(wobble, fore, { x: 200, y: 276 }, 12)
    expect(canDrop(outside)).toBe(false)
    expect(canDrop(enterDrop(outside, heap, point, 12))).toBe(false)
    const departed = enterDrop(outside, nowhere, { x: 200, y: 310 }, 12)
    expect(canDrop(enterDrop(departed, heap, point, 12))).toBe(true)
  })

  test('a new recipient cannot replace an identical exchange at a moved place', () => {
    const alice = { place: 'alice', quote: 'exchange a red for ten whites' }
    const bob = { place: 'bob', quote: alice.quote }
    const began = enterDrop(undefined, alice, point, 5)
    expect(canDrop(observeDrop(began, bob, point))).toBe(false)
  })

  test('the same exchange may remain through a turn, but a changed price cannot', () => {
    const old = { place: 'pot', quote: 'exchange 10 whites' }
    const changed = { place: 'pot', quote: 'bet 10' }
    const began = enterDrop(undefined, old, point, 12)
    expect(canDrop(observeDrop(began, old, point))).toBe(true)
    const withdrawn = observeDrop(began, changed, point)
    expect(canDrop(withdrawn)).toBe(false)
    expect(canDrop(enterDrop(withdrawn, changed, { x: 240, y: 275 }, 12))).toBe(
      false
    )
    expect(canDrop(observeDrop(withdrawn, old, point))).toBe(false)
  })

  test('a redraw cannot undo a withdrawal or treat an empty place as new intent', () => {
    const began = enterDrop(undefined, nowhere, point, 12)
    const withdrawn = observeDrop(began, heap, point)
    expect(canDrop(withdrawn)).toBe(false)
    expect(canDrop(observeDrop(withdrawn, heap, point))).toBe(false)
    expect(canDrop(observeDrop(withdrawn, fore, point))).toBe(false)
    expect(canDrop(enterDrop(began, heap, { x: 290, y: 300 }, 12))).toBe(true)
  })
})
