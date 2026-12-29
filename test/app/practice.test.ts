import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  practice,
  resetPractice,
  leavePractice
} from '../../src/app/talk/practice.ts'
import type { Said } from '../../src/app/things/said.ts'

function arrive() {
  const heard: Said[] = []
  const refused = vi.fn()
  const talk = practice({
    said: t => heard.push(t),
    refused,
    glimpse: () => {}
  })
  vi.advanceTimersByTime(0)
  return { talk, now: () => heard.at(-1)!, refused }
}
const store = new Map<string, string>()
beforeEach(() => {
  vi.useFakeTimers()
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value)
  })
})
afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('single player', () => {
  it('reload.stays: the same cards, chips and choices are heard after returning', () => {
    const first = arrive()
    expect(first.now().players.map(p => p.name)).toEqual([
      '~me',
      '~1',
      '~2',
      '~3'
    ])
    first.talk.say({ t: 'deal', v: first.now().v })
    const hand = first.now().hand!
    const cards = hand.seats
      .find(s => s.id === 'you')!
      .down!.slice(0, 2) as number[]
    first.talk.say({ t: 'pick', cards, no: hand.no, n: hand.n })
    const before = first.now()
    expect(before.hand?.seats.find(s => s.id === 'you')?.up).toEqual(cards)
    first.talk.leave()
    vi.advanceTimersByTime(5000)
    const returned = arrive()
    expect(returned.now()).toEqual(before)
    vi.advanceTimersByTime(3000)
    expect(
      returned.now().hand?.seats.filter(s => s.ready).length
    ).toBeGreaterThan(1)
    returned.talk.leave()
  })

  it('solo.not-a-room: Start over replaces the saved table and stops old bots', () => {
    const first = arrive()
    first.talk.say({ t: 'deal', v: first.now().v })
    expect(first.now().hand).not.toBeNull()
    resetPractice()
    vi.advanceTimersByTime(10000)
    const fresh = arrive()
    expect(fresh.now().hand).toBeNull()
    expect(fresh.now().players.map(p => p.chips)).toEqual([300, 300, 300, 300])
    fresh.talk.leave()
    first.talk.leave()
  })

  it('leaving folds the hand instead of starting over', () => {
    const first = arrive()
    first.talk.say({ t: 'deal', v: first.now().v })
    leavePractice()
    first.talk.leave()
    const returned = arrive()
    expect(returned.now().hand?.seats.find(s => s.id === 'you')?.folded).toBe(
      true
    )
    expect(returned.now().players.map(p => p.chips)).toEqual([
      299, 299, 299, 299
    ])
    returned.talk.leave()
  })
})
