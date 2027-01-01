// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import {
  newPracticeSession,
  playPractice,
  practice
} from '../../src/app/talk/practice.ts'
import type { Exchange } from '../../src/app/talk/talk.ts'
import type { Said } from '../../src/app/things/said.ts'

const key = 'react-solo'
const YOU = 'me'
const THEM = '~0'
const setMix = (table: E.Table, who: string, has: E.Chips) => {
  const player = E.player(table, who)
  player.has = has
  player.chips = E.worth(has)
}
const cleanups: (() => void)[] = []
beforeEach(() => {
  vi.useFakeTimers()
  history.replaceState(null, '', '/')
  localStorage.clear()
})
afterEach(() => {
  for (const stop of cleanups.splice(0)) stop()
  vi.useRealTimers()
})

function receive(own: E.Chips, holder: E.Chips) {
  const table = E.newTable()
  E.sit(table, YOU, YOU)
  E.sit(table, THEM, THEM)
  setMix(table, YOU, own)
  setMix(table, THEM, holder)
  localStorage.setItem(key, JSON.stringify({ table, wants: null }))
  let shown: Said | undefined
  const refused = vi.fn()
  const talk = practice({
    said: s => {
      shown = s
    },
    refused,
    lifted: () => {}
  })
  cleanups.push(talk.leave)
  vi.runOnlyPendingTimers()
  return {
    talk,
    refused,
    shown: () => shown!,
    saved: () => JSON.parse(localStorage.getItem(key)!) as { table: E.Table },
    own: () => shown!.players.find(p => p.id === YOU)!.has,
    other: () => shown!.players.find(p => p.id === THEM)!.has
  }
}
const blackFor = (back: E.Chips): Exchange => ({
  t: 'exchange',
  with: THEM,
  c: [1, 0, 0],
  back,
  by: [0]
})

it('chip.keeps-entered-offer: refuses a stale return, even if the new mix is worth the same', () => {
  // Four reds and ten whites were quoted when the holder had four reds. It has since changed one.
  const rig = receive([1, 8, 0], [0, 3, 30])
  const before = rig.saved()
  rig.talk.say(blackFor([0, 4, 10]))
  expect(rig.refused).toHaveBeenCalledOnce()
  expect(rig.saved()).toEqual(before)
  // Another choice with the actual holder must still work, proving that refusal did not spend the black.
  rig.talk.say(blackFor([0, 3, 20]))
  expect(rig.own()).toEqual([0, 11, 20])
  expect(rig.other()).toEqual([1, 0, 10])
  expect(rig.shown().news?.back).toEqual([0, 3, 20])
})

it('chip.keeps-entered-offer: the latest holder can fulfill the same quote through a different sequence', () => {
  const rig = receive([1, 8, 0], [0, 5, 10])
  const before = rig.shown().news!.n
  // The old one-swap plan no longer returns the desired mix, but the same exchange can use two swaps.
  rig.talk.say(blackFor([0, 4, 10]))
  expect(rig.refused).not.toHaveBeenCalled()
  expect(rig.own()).toEqual([0, 12, 10])
  expect(rig.other()).toEqual([1, 1, 0])
  expect(rig.shown().news).toMatchObject({
    n: before + 1,
    c: [1, 0, 0],
    back: [0, 4, 10]
  })
})

it('exchange.not-possible-goes-back: a multi-swap refusal does not spend the first chip', () => {
  const rig = receive([0, 2, 0], [0, 0, 10])
  const before = rig.saved()
  rig.talk.say({
    t: 'exchange',
    with: THEM,
    c: [0, 2, 0],
    back: [0, 0, 20],
    by: [1, 1]
  })
  expect(rig.refused).toHaveBeenCalledOnce()
  expect(rig.saved()).toEqual(before)
  rig.talk.say({
    t: 'exchange',
    with: THEM,
    c: [0, 1, 0],
    back: [0, 0, 10],
    by: [1]
  })
  expect(rig.own()).toEqual([0, 1, 10])
  expect(rig.other()).toEqual([0, 1, 0])
})

// A gallery story owns its session for as long as that story is mounted.
it('two independent practice sessions never read or write the saved game', () => {
  const saved = JSON.stringify({ table: E.newTable(), wants: null })
  localStorage.setItem(key, saved)
  const fixture = newPracticeSession()
  const original = structuredClone(fixture)
  const seenA = vi.fn<(said: Said) => void>()
  const seenB = vi.fn<(said: Said) => void>()
  const persistA = vi.fn()
  const persistB = vi.fn()
  const join = (said: typeof seenA, persist: typeof persistA) =>
    playPractice(
      { said, refused: vi.fn(), lifted: vi.fn() },
      structuredClone(fixture),
      persist
    )
  const first = join(seenA, persistA)
  const second = join(seenB, persistB)
  cleanups.push(first.leave, second.leave)
  vi.runOnlyPendingTimers()
  expect(seenA.mock.lastCall?.[0]).toEqual(seenB.mock.lastCall?.[0])
  first.say({ t: 'deal' })
  expect(seenA.mock.lastCall?.[0].hand?.street).toBe(0)
  expect(seenB.mock.lastCall?.[0].hand).toBeNull()
  expect(persistA).toHaveBeenCalledTimes(2)
  expect(persistB).toHaveBeenCalledOnce()
  expect(localStorage.getItem(key)).toBe(saved)
  expect(fixture).toEqual(original)
  first.leave()
  vi.runOnlyPendingTimers()
  expect(seenA).toHaveBeenCalledTimes(2)
})
