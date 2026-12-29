// What is heard of whole random evenings, without a speaker.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { spotOf } from '../../src/app/layout/spot.ts'
import { dice, evening } from '../../src/app/situations/evening.ts'
import { heard } from '../../src/app/sound/heard.ts'
import { chipsPutDown } from '../../src/app/sound/knocks.ts'
import { listen } from '../../src/app/sound/listen.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { createTakes } from '../../src/app/sound/takes.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { takeSeat } from '../../src/app/state/seat.ts'
import { createTouch } from '../../src/app/touch/touch.ts'
import { toggleCard } from '../../src/app/touch/drop.ts'
import { act } from '../../src/app/talk/talk.ts'
import { createTable } from '../../src/app/state/play.ts'
import { bet, letGo, take } from '../../src/app/things/hand.ts'
import { cardsIn, chipsIn, type Thing } from '../../src/app/things/thing.ts'

const PEOPLE = ['p0', 'p1', 'p2', 'p3']
const LAPTOP = layoutFor({ width: 1470, height: 800 }, PEOPLE)
const random = (seed: number) => {
  const roll = dice(seed)
  return () => roll(1_000_000) / 1_000_000
}
const momentsOf = (seed: number) => [...evening({ seed, people: 4, hands: 4 })]

interface Landed {
  thing: Thing
  time: number
  x: number
}
/** An evening as p0 lives it: what came to rest and when, as the table marks it, and what was heard. */
function follow(seed: number) {
  const table = createTable()
  const chance = random(seed)
  const landed: Landed[] = []
  const sounds: (Sound & { begun: number })[] = []
  table.store.subscribe((now, was) => {
    for (const thing of now.things) {
      if (!was.trips.has(thing.id) || now.trips.has(thing.id)) continue
      const spot = spotOf(LAPTOP, thing, aroundOf(now, thing))
      const x = spot.x + spot.width / 2
      landed.push({ thing, time: Date.now(), x })
    }
    for (const sound of heard(was, now, LAPTOP, chance))
      sounds.push({ ...sound, begun: Date.now() })
  })
  const moments = momentsOf(seed)
  for (const moment of moments) {
    table.hear(moment('p0'))
    vi.runAllTimers()
  }
  return { moments, landed, sounds }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('whole evenings', () => {
  const seeds = Array.from({ length: 6 }, (_, seed) => seed)

  it('sound.on-landing: each chip and card that comes to rest is heard once, when it does', () => {
    for (const seed of seeds) {
      const { landed, sounds } = follow(seed)
      const left = [...landed]
      for (const { things, begun, knocks } of sounds)
        for (const id of things) {
          const next = left.findIndex(l => l.thing.id === id)
          const [{ time }] = left.splice(next, 1)
          const first = begun + knocks[0].at
          const last = begun + knocks.at(-1)!.at
          expect(first).toBeGreaterThanOrEqual(begun)
          expect(first).toBeLessThanOrEqual(time)
          expect(last).toBeGreaterThanOrEqual(time - 140)
        }
      expect(landed.length).toBeGreaterThan(500)
      expect(left).toEqual([])
    }
  })

  it('sound.table-only: what moved is heard, and a check is two raps, and that is all', () => {
    for (const seed of seeds) {
      const { moments, sounds } = follow(seed)
      const decisions = new Map(
        moments
          .map(moment => moment('p0').hand)
          .filter(hand => hand?.did)
          .map(hand => [`${hand!.no} ${hand!.n}`, hand!.did!.k])
      )
      const checks = [...decisions.values()].filter(k => k === 'check')
      const raps = sounds.filter(s => !s.things.length)
      expect(raps.length).toBe(checks.length)
      for (const { knocks } of raps)
        expect(knocks.filter(k => k.recording === 'knock').length).toBe(2)
      for (const { knocks, things } of sounds)
        if (things.length)
          expect(knocks.some(k => k.recording === 'knock')).toBe(false)
    }
  })

  it('sound.from-its-place: what lies on the left is heard a little to the left', () => {
    const { landed, sounds } = follow(1)
    const middle = LAPTOP.width / 2
    const alone = sounds.filter(s => s.things.length === 1)
    for (const { things, side, begun } of alone) {
      const { x } = landed.find(
        l => l.thing.id === things[0] && l.time >= begun
      )!
      expect(Math.sign(side)).toBe(Math.sign(x - middle))
      expect(Math.abs(side)).toBeLessThanOrEqual(0.7)
    }
    expect(alone.some(s => s.side < -0.1)).toBe(true)
    expect(alone.some(s => s.side > 0.1)).toBe(true)
  })

  it('sound.others-quieter: a card dealt to somebody else is softer than yours', () => {
    const { landed, sounds } = follow(1)
    const loudness = { yours: new Set<number>(), theirs: new Set<number>() }
    for (const { things, knocks, begun } of sounds) {
      const { thing } =
        landed.find(l => l.thing.id === things[0] && l.time >= begun) ?? {}
      if (thing?.is !== 'card' || thing.place === 'deck') continue
      const whose = thing.place.endsWith(':p0') ? 'yours' : 'theirs'
      if (things.length === 1) loudness[whose].add(knocks[0].loud)
    }
    expect(Math.max(...loudness.theirs)).toBeLessThan(
      Math.min(...loudness.yours)
    )
  })

  it('sound.not-afterwards: what was missed is not heard when you come back', () => {
    const table = createTable()
    const sounds: Sound[] = []
    table.store.subscribe((now, was) => {
      sounds.push(...heard(was, now, LAPTOP, Math.random))
    })
    momentsOf(3)
      .filter((_, i) => i % 15 === 0)
      .forEach(moment => {
        table.hear(moment('p0'))
        vi.runAllTimers()
      })
    expect(sounds).toEqual([])
  })
})

describe('sound.together: a handful put down', () => {
  it('is heard as a few uneven clicks that die away, not as one per chip', () => {
    const loud = { first: 0, last: 0 }
    for (let seed = 0; seed < 50; seed++) {
      const [chip, , ...clicks] = chipsPutDown(10, true, 100, random(seed))
      expect(clicks.length).toBeGreaterThanOrEqual(2)
      expect(clicks.length).toBeLessThan(7)
      const times = [chip, ...clicks].map(k => k.at)
      const gaps = times.slice(1).map((time, i) => time - times[i])
      expect(Math.min(...gaps)).toBeGreaterThan(16)
      expect(new Set(gaps.map(Math.round)).size).toBeGreaterThan(1)
      loud.first += clicks[0].loud
      loud.last += clicks.at(-1)!.loud
    }
    expect(loud.last).toBeLessThan(loud.first * 0.8)
  })

  it('is a single knock when it is a single chip', () => {
    const knocks = chipsPutDown(1, true, 100, random(1))
    expect(new Set(knocks.map(k => k.at))).toEqual(new Set([100]))
  })
})

it('sound.never-the-same-twice: no recording comes twice in a row', () => {
  const next = createTakes(random(1))
  const last = new Map<string, number>()
  for (const { knocks } of follow(2).sounds)
    for (const { recording } of knocks) {
      const { start } = next(recording)
      expect(start).not.toBe(last.get(recording))
      last.set(recording, start)
    }
})

describe('listening to a table', () => {
  /** You at a table with chips in front of you, on a page that can be looked away from. */
  function sit() {
    const page = Object.assign(new EventTarget(), { hidden: false })
    vi.stubGlobal('document', page)
    const table = createTable()
    const played: Sound[] = []
    const speaker = {
      wake: vi.fn(),
      hush: vi.fn(),
      play: (sound: Sound) => void played.push(sound)
    }
    const leave = listen(table.store, () => LAPTOP, speaker)
    table.hear(momentsOf(1)[3]('p0'))
    vi.runAllTimers()
    played.length = 0
    const things = () => table.store.getState().things
    const look = (hidden: boolean) => {
      page.hidden = hidden
      page.dispatchEvent(new Event('visibilitychange'))
    }
    return {
      table,
      played,
      speaker,
      leave,
      look,
      page,
      /** You take so many of your white chips, or let go of what you hold. */
      take: (n: number) => {
        const stack = chipsIn(things(), 'stacks:p0', 'white').slice(-n)
        table.move(take(things(), stack), 110)
      },
      letGo: () => table.move(letGo(things(), 'p0'), 260)
    }
  }

  it('act.gives-feedback: a chip you touch is heard at once', () => {
    const t = sit()
    t.take(1)
    expect(t.played.length).toBe(1)
  })

  it('sound.on-landing: chips picked up again on their way are not heard landing', () => {
    const t = sit()
    t.take(3)
    vi.advanceTimersByTime(110)
    t.letGo()
    vi.advanceTimersByTime(100)
    t.take(3)
    vi.runAllTimers()
    expect(t.played.length).toBe(2)
    t.letGo()
    vi.runAllTimers()
    expect(t.played.length).toBe(3)
  })

  it('sound.not-afterwards: a page nobody looks at is silent, and stays so when they come back', () => {
    const t = sit()
    t.take(2)
    vi.advanceTimersByTime(110)
    t.letGo()
    t.look(true)
    expect(t.speaker.hush).toHaveBeenCalledOnce()
    t.take(1)
    t.look(false)
    vi.runAllTimers()
    expect(t.played.length).toBe(1)
    expect(t.speaker.wake).toHaveBeenCalledOnce()
  })

  it('a lift followed immediately by a landing has both physical contacts', () => {
    const t = sit()
    t.take(1)
    t.letGo()
    vi.runAllTimers()
    expect(t.played.length).toBe(2)
  })

  it('a silently interrupted lift or refused drop has no return contact', () => {
    const t = sit()
    t.take(1)
    const things = t.table.store.getState().things
    t.table.move(letGo(things, 'p0'), 260, {}, [], true)
    vi.runAllTimers()
    expect(t.played.length).toBe(1)
    t.take(1)
    t.table.move(letGo(t.table.store.getState().things, 'p0'), 260, {
      said: true
    })
    t.table.refuse()
    vi.runAllTimers()
    expect(t.played.length).toBe(2)
  })

  it('a dragged chip is heard landing once if the actual call is confirmed in time', () => {
    const t = sit()
    const moments = momentsOf(1)
    t.table.hear(moments[41]('p0'), false)
    t.take(1)
    const things = t.table.store.getState().things
    const id = chipsIn(things, 'fingers')[0].id
    t.table.move(bet(things, 'p0'), 130, { said: true })
    vi.advanceTimersByTime(40)
    t.table.hear(moments[42]('p0'))
    vi.runAllTimers()
    expect(t.played.filter(s => s.things.includes(id))).toHaveLength(2)
    t.table.hear(moments[42]('p0'))
    vi.runAllTimers()
    expect(t.played.filter(s => s.things.includes(id))).toHaveLength(2)
  })

  it('an unconfirmed call is silent at landing and its delayed view does not replay that contact', () => {
    const t = sit()
    const moments = momentsOf(1)
    t.table.hear(moments[41]('p0'), false)
    t.take(1)
    const things = t.table.store.getState().things
    const id = chipsIn(things, 'fingers')[0].id
    t.table.move(bet(things, 'p0'), 130, { said: true })
    vi.advanceTimersByTime(160)
    expect(t.played.filter(s => s.things.includes(id))).toHaveLength(1)
    t.table.hear(moments[42]('p0'))
    vi.runAllTimers()
    expect(t.played.filter(s => s.things.includes(id))).toHaveLength(1)
  })

  it('sound.not-afterwards: direct recovery cancels already planned contacts', () => {
    const t = sit()
    t.take(1)
    t.letGo()
    t.table.hear(momentsOf(1)[15]('p0'), false)
    vi.runAllTimers()
    expect(t.played.length).toBe(1)
  })

  it('a card carried again before its first landing does not sound while in the hand', () => {
    const t = sit()
    t.table.hear(momentsOf(1)[4]('p0'), false)
    const card = cardsIn(t.table.store.getState().things, 'hand:p0')[0]
    expect(toggleCard(t.table, card.id)).toBe(true)
    vi.advanceTimersByTime(35)
    const state = t.table.store.getState()
    const selected = cardsIn(state.things, 'spots')[0]
    const spot = spotOf(LAPTOP, selected, aroundOf(state, selected))
    const touch = createTouch({
      table: t.table,
      layout: () => LAPTOP,
      say: vi.fn()
    })
    expect(
      touch.down({
        id: 1,
        by: 'mouse',
        x: spot.x + spot.width / 2,
        y: spot.y + spot.height / 2
      })
    ).toBe(true)
    touch.move({ id: 1, by: 'mouse', x: 80, y: 120 })
    expect(t.table.store.getState().hand?.moved).toBe(true)
    vi.advanceTimersByTime(180)
    expect(t.played).toEqual([])
    touch.cancel(1)
    vi.runAllTimers()
    expect(t.played).toEqual([])
  })

  it('sound.not-afterwards: steps queued before a hidden page remain silent on return', () => {
    const t = sit()
    t.table.hear(momentsOf(1)[4]('p0'))
    t.table.muteQueued()
    t.look(true)
    t.look(false)
    vi.runAllTimers()
    expect(t.played).toEqual([])
  })

  it('is over when you leave', () => {
    const t = sit()
    t.leave()
    t.take(1)
    t.page.dispatchEvent(new Event('pointerup'))
    expect(t.played).toEqual([])
    expect(t.speaker.wake).not.toHaveBeenCalled()
  })
})

it('hiding the table does not acknowledge a pending request', async () => {
  const page = Object.assign(new EventTarget(), { hidden: false })
  vi.stubGlobal('document', page)
  const moment = momentsOf(1)[13]('p0')
  const seat = takeSeat(hears => {
    hears.said(moment)
    return { say: vi.fn(), show: vi.fn(), leave: vi.fn() }
  })
  const leave = seat.arrive()
  const answered = vi.fn()
  void seat.say(act(moment, { k: 'check' })).then(answered)
  page.hidden = true
  page.dispatchEvent(new Event('visibilitychange'))
  page.hidden = false
  page.dispatchEvent(new Event('visibilitychange'))
  await Promise.resolve()
  expect(seat.table.store.getState().said).toBe(true)
  expect(answered).not.toHaveBeenCalled()
  leave()
})
