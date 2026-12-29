import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { saidTo } from '../../src/app/situations/evening.ts'
import { listen } from '../../src/app/sound/listen.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { createTable } from '../../src/app/state/play.ts'
import { offeredAt, targetAtPlace } from '../../src/app/state/target.ts'
import { exchangeRequest } from '../../src/app/things/offers.ts'
import { localExchange } from '../../src/app/talk/local-exchange.ts'
import { take } from '../../src/app/things/hand.ts'
import { chipsIn } from '../../src/app/things/thing.ts'
import { roomWith } from '../exchange-fixture.ts'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('sound of a quoted exchange', () => {
  function exchange(capable = false) {
    const room = roomWith([2, 8, 0], [0, 4, 20], [0, 0, 10])
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    function seat(me: string) {
      const table = createTable()
      const state = table.store.getState
      const layout = layoutFor({ width: 1470, height: 800 }, [
        me,
        ...['0', '1', '2'].filter(id => id !== me),
        'free:3'
      ])
      const sounds: Sound[] = []
      const hush = vi.fn()
      const leave = listen(table.store, () => layout, {
        wake: vi.fn(),
        hush,
        play: sound => void sounds.push(sound)
      })
      const hear = (looking = true) =>
        table.hear(
          {
            ...saidTo(me, room.t),
            stackGeneration: capable ? room.stackGeneration : undefined
          },
          looking
        )
      hear()
      return { table, state, sounds, hush, hear, leave }
    }
    const giver = seat('0')
    const holder = seat('1')
    const chip = chipsIn(giver.state().things, 'stacks:0', 'black').at(-1)!
    giver.table.move(take(giver.state().things, [chip]), 0)
    giver.table.store.setState({
      target: targetAtPlace(giver.state(), 'stacks:1')
    })
    const offer = offeredAt(giver.state(), 'stacks:1')
    if (offer.does !== 'exchange') throw new Error('missing offer')
    const quote = exchangeRequest(offer, false)
    expect(quote.back).toEqual([0, 4, 10])
    expect(giver.table.sendExchange(quote)).toBe(true)
    vi.runAllTimers()
    expect(giver.sounds).toHaveLength(1)
    giver.sounds.length = 0
    return { giver, holder, room, quote, chip }
  }
  it('sounds both actual halves only once, after a matching acceptance and acknowledgement', () => {
    const { giver, holder, room, quote, chip } = exchange()
    localExchange(room.t, '0', quote)
    giver.hear()
    holder.hear()
    vi.advanceTimersByTime(420)
    expect(giver.sounds).toEqual([])
    expect(giver.state().pendingExchange?.ids).toEqual(new Set([chip.id]))
    expect(
      holder.sounds.map(s => s.things.length).sort((a, b) => a - b)
    ).toEqual([1, 14])
    expect(new Set(holder.sounds.map(s => s.knocks[0].at))).toEqual(
      new Set([400])
    )
    giver.table.confirmExchange(quote)
    expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
      'stacks:1'
    )
    expect(
      [...giver.state().trips.values()].every(
        t => t.delay === 0 && t.sound === undefined
      )
    ).toBe(true)
    vi.runAllTimers()
    expect(
      giver.sounds.map(s => s.things.length).sort((a, b) => a - b)
    ).toEqual([1, 14])
    expect(new Set(giver.sounds.map(s => s.knocks[0].at))).toEqual(
      new Set([400])
    )
    giver.hear()
    holder.hear()
    giver.table.confirmExchange(quote)
    vi.runAllTimers()
    expect(giver.sounds).toHaveLength(2)
    expect(holder.sounds).toHaveLength(2)
    giver.leave()
    holder.leave()
  })
  it('keeps the released chip when the answer reaches us before its accepted view', () => {
    const { giver, holder, room, quote, chip } = exchange()
    localExchange(room.t, '0', quote)
    giver.table.confirmExchange(quote)
    vi.runAllTimers()
    expect(giver.state().pendingExchange?.answered).toBe(true)
    expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
      'fingers'
    )
    expect(giver.sounds).toEqual([])
    giver.hear()
    vi.runAllTimers()
    expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
      'stacks:1'
    )
    expect(
      giver.sounds.map(s => s.things.length).sort((a, b) => a - b)
    ).toEqual([1, 14])
    expect(giver.state().pendingExchange).toBeNull()
    giver.leave()
    holder.leave()
  })
  it('is silent if an accepted view is waiting for the answer when the page hides', () => {
    const { giver, holder, room, quote, chip } = exchange()
    localExchange(room.t, '0', quote)
    giver.hear()
    giver.table.muteQueued()
    expect(giver.state().pendingExchange?.quote).toBe(quote)
    giver.table.confirmExchange(quote)
    vi.runAllTimers()
    expect(giver.sounds).toEqual([])
    expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
      'stacks:1'
    )
    giver.leave()
    holder.leave()
  })
  it('mutes a pending quote hidden before its matching view arrives', () => {
    for (const recovering of [false, true]) {
      const { giver, holder, room, quote, chip } = exchange()
      giver.table.confirmExchange(quote)
      giver.table.muteQueued()
      // On reconnect even the first current view may still predate acceptance.
      if (recovering) giver.hear(false)
      localExchange(room.t, '0', quote)
      giver.hear()
      vi.runAllTimers()
      expect(giver.sounds).toEqual([])
      expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
        'stacks:1'
      )
      expect(giver.state().pendingExchange).toBeNull()
      giver.leave()
      holder.leave()
    }
  })
  it('draws recovered chip counts silently when a pending view loses the receipt sequence', () => {
    for (const answerFirst of [false, true]) {
      const { giver, holder, room, quote } = exchange()
      localExchange(room.t, '0', quote)
      if (answerFirst) giver.table.confirmExchange(quote)
      giver.table.hear({ ...saidTo('0', room.t), exchangeSeq: undefined })
      if (!answerFirst) giver.table.confirmExchange(quote)
      vi.runAllTimers()
      expect(giver.sounds).toEqual([])
      expect(giver.state().trips.size).toBe(0)
      expect(giver.state().pendingExchange).toBeNull()
      expect(chipsIn(giver.state().things, 'fingers')).toHaveLength(0)
      expect(chipsIn(giver.state().things, 'stacks:0', 'black')).toHaveLength(1)
      expect(chipsIn(giver.state().things, 'stacks:1', 'black')).toHaveLength(1)
      giver.leave()
      holder.leave()
    }
  })
  it('keeps the observed transfer through a reconnect without replaying it', () => {
    const { giver, holder, room, quote, chip } = exchange()
    localExchange(room.t, '0', quote)
    giver.hear()
    giver.table.muteQueued()
    giver.hear(false)
    giver.table.confirmExchange(quote)
    vi.runAllTimers()
    expect(giver.sounds).toEqual([])
    expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
      'stacks:1'
    )
    expect(giver.state().pendingExchange).toBeNull()
    giver.leave()
    holder.leave()
  })
  it('draws recovered stack positions silently across a server capability change', () => {
    const { giver, holder, room, quote } = exchange(true)
    localExchange(room.t, '0', quote)
    giver.table.confirmExchange(quote)
    giver.hear()
    expect(giver.state().trips.size).toBeGreaterThan(0)
    vi.advanceTimersByTime(100)
    expect(giver.sounds).toEqual([])
    giver.hush.mockClear()

    // The old server knows the accepted money but not its logical columns.
    giver.table.hear({
      ...saidTo('0', room.t),
      stackSources: undefined,
      stackGeneration: undefined
    })
    vi.runAllTimers()
    expect(giver.state().snap).toBe(true)
    expect(giver.state().trips.size).toBe(0)
    expect(giver.state().soundAct).toBeNull()
    expect(giver.state().pendingExchange).toBeNull()
    expect(giver.hush).toHaveBeenCalled()
    expect(giver.sounds).toEqual([])
    expect(chipsIn(giver.state().things, 'stacks:0', 'black')).toHaveLength(1)
    expect(chipsIn(giver.state().things, 'stacks:1', 'black')).toHaveLength(1)

    giver.hear()
    vi.runAllTimers()
    expect(giver.state().snap).toBe(true)
    expect(giver.sounds).toEqual([])
    giver.leave()
    holder.leave()
  })
  it('stays silent when an unaccepted quote returns or a stale reply resynchronizes it', () => {
    for (const why of ['none', 'late']) {
      const { giver, holder, quote, chip } = exchange()
      giver.table.refuse(true, why, quote)
      vi.runAllTimers()
      expect(giver.sounds).toEqual([])
      expect(giver.state().things.find(t => t.id === chip.id)?.place).toBe(
        'stacks:0'
      )
      expect(giver.state().pendingExchange).toBeNull()
      giver.leave()
      holder.leave()
    }
  })
})
