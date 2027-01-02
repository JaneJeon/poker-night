import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { AT_REST, chipSpot, type Point } from '../../src/app/layout/spot.ts'
import { placeUnder } from '../../src/app/layout/under.ts'
import { createTable } from '../../src/app/state/play.ts'
import { aboveFinger, heldAt, type Hand } from '../../src/app/state/grip.ts'
import { carriedTo } from '../../src/app/state/target.ts'
import { dropChoice } from '../../src/app/signs/choices.ts'
import { createTouch, type Pointer } from '../../src/app/touch/touch.ts'
import { chipsIn, worthOf } from '../../src/app/things/thing.ts'
import { layOut, stackFromTop, take } from '../../src/app/things/hand.ts'
import type { Say } from '../../src/app/talk/talk.ts'
import { onSecondRound, saidTo } from './evening.ts'

const YOU = 'me'
const people = [YOU, '~0', '~1', '~2']
function seated(n = 4) {
  const game = E.newTable()
  for (const id of people.slice(0, n)) E.sit(game, id, id)
  return game
}

const cleanups: (() => void)[] = []
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  for (const stop of cleanups.splice(0)) stop()
  vi.useRealTimers()
})

function tableWith(game: E.Table, by: Pointer['by'] = 'mouse') {
  const table = createTable()
  const state = table.store.getState
  let height = 681
  const sends: Say[] = []
  const layout = () =>
    layoutFor(
      { width: 402, height },
      state().table!.players.map(p => p.id)
    )
  const hear = () => {
    table.hear(saidTo(YOU, game))
    vi.runAllTimers()
  }
  hear()
  const touch = createTouch({
    table,
    layout,
    say: message => {
      sends.push(message)
      if (message.t === 'act') E.act(game, YOU, message.move)
      if (message.t === 'exchange')
        for (const k of message.by) E.swap(game, YOU, k, message.with)
    }
  })
  const stop = touch.watch()
  cleanups.push(() => {
    stop()
    table.stop()
  })
  const p = ({ x, y }: Point): Pointer => ({ x, y, by, id: 1 })
  const held = (p: Point) => ({
    ...p,
    y: p.y + (by === 'finger' ? aboveFinger(681) : 0)
  })
  return {
    state,
    table,
    touch,
    lay: layout,
    hear,
    sends,
    resize(h: number) {
      height = h
      touch.redraw()
    },
    pickRed() {
      const chip = stackFromTop(state().things, YOU, 'red', 0)[0]
      const spot = chipSpot(layout(), chip, AT_REST)
      expect(
        touch.down(
          p({ x: spot.x + spot.width / 2, y: spot.y + spot.height / 4 })
        )
      ).toBe(true)
    },
    move(to: Point) {
      touch.move(p(held(to)))
    },
    release(at: Point) {
      touch.up(p(held(at)))
    },
    paid: () =>
      E.view(game, '~0', () => true).hand!.seats.find(s => s.id === YOU)!.bet,
    choice: () => dropChoice(state()),
    held: () => worthOf(chipsIn(state().things, 'fingers'))
  }
}

const points = (width = 402, height = 611) =>
  Array.from({ length: Math.floor(height / 5) }, (_, j) =>
    Array.from({ length: Math.floor(width / 5) }, (_, i) => ({
      x: i * 5 + 2,
      y: j * 5 + 2
    }))
  ).flat()

function movedHeap(rig: ReturnType<typeof tableWith>) {
  const before = rig.lay()
  const after = layoutFor({ width: 402, height: 611 }, people)
  return points().find(
    p =>
      placeUnder(before, p, true) === null &&
      [p, { x: p.x + 1, y: p.y }].every(
        p => placeUnder(after, p, true) === 'heap'
      )
  )!
}

describe('chip.keeps-entered-offer', () => {
  for (const by of ['mouse', 'finger'] as const) {
    it(`${by}: a moving heap cannot turn empty ground into a bet`, () => {
      const rig = tableWith(onSecondRound(), by)
      const into = movedHeap(rig)
      expect(into).toBeDefined()
      rig.pickRed()
      rig.move(into)
      expect(rig.held()).toBe(10)
      expect(rig.choice()).toBeNull()
      rig.resize(611)
      expect(rig.state().target?.place).toBe('heap')
      expect(rig.choice()).toBeNull()
      const wobble = { ...into, x: into.x + 1 }
      rig.move(wobble)
      expect(rig.choice()).toBeNull()
      rig.release(wobble)
      expect(rig.sends).toEqual([])
      expect(rig.paid()).toBe(0)
      expect(rig.held()).toBe(0)
    })
    it(`${by}: bringing the held chips away and back enters the new offer`, () => {
      const rig = tableWith(onSecondRound(), by)
      const into = movedHeap(rig)
      rig.pickRed()
      rig.move(into)
      rig.resize(611)
      const away = points().find(
        p =>
          placeUnder(rig.lay(), p, true) === null &&
          Math.hypot(p.x - into.x, p.y - into.y) > 60
      )!
      rig.move(away)
      rig.move(into)
      expect(rig.choice()?.says).toEqual({ is: 'bet', n: 10 })
      rig.release(into)
      expect(rig.sends).toHaveLength(1)
      expect(rig.paid()).toBe(10)
    })
  }

  it('a new person under the held chip does not inherit the previous exchange', () => {
    const game = seated()
    const rig = tableWith(game)
    const before = rig.lay()
    const after = layoutFor({ width: 402, height: 681 }, [YOU, '~0', '~2'])
    const point = points(402, 681).find(
      p =>
        placeUnder(before, p, true) === 'stacks:~1' &&
        placeUnder(after, p, true) === 'stacks:~2'
    )!
    expect(point).toBeDefined()
    rig.pickRed()
    rig.move(point)
    expect(rig.choice()?.hears).toMatchObject({ t: 'exchange', with: '~1' })
    E.leave(game, '~1')
    rig.hear()
    expect(rig.state().target?.place).toBe('stacks:~2')
    expect(rig.choice()).toBeNull()
    rig.move({ ...point, x: point.x + 1 })
    rig.release({ ...point, x: point.x + 1 })
    expect(rig.sends).toEqual([])
  })

  it('an unrelated table update leaves the same bet intact', () => {
    const game = onSecondRound()
    const rig = tableWith(game)
    const { x, y } = rig.lay().heap
    const point = { x, y }
    rig.pickRed()
    rig.move(point)
    expect(rig.choice()?.says).toEqual({ is: 'bet', n: 10 })
    E.swap(game, '~0', 1, '~1')
    rig.hear()
    expect(rig.choice()?.says).toEqual({ is: 'bet', n: 10 })
    rig.release(point)
    expect(rig.paid()).toBe(10)
  })

  it('the same exchange may stay offered while a different swap sequence is needed', () => {
    const game = seated(2)
    const own = E.player(game, YOU)
    const other = E.player(game, '~0')
    own.has = [1, 8, 0]
    own.chips = 130
    other.has = [0, 4, 20]
    other.chips = 60
    const rig = tableWith(game)
    const at = points(402, 681).find(
      p => placeUnder(rig.lay(), p, true) === 'stacks:~0'
    )!
    const hand: Hand = {
      pointer: 1,
      by: 'mouse',
      grip: { is: 'chips', kind: 'black', stack: 0 },
      start: at,
      at,
      moved: true
    }
    const top = stackFromTop(rig.state().things, YOU, 'black', 0)[0]
    rig.table.move(take(rig.state().things, [top]), 0, { hand })
    const target = carriedTo(rig.state(), rig.lay(), hand)!
    rig.table.store.setState({ target })
    expect(rig.choice()?.hears).toMatchObject({
      t: 'exchange',
      with: '~0',
      back: [0, 4, 10],
      by: [0]
    })
    other.has = [0, 5, 10]
    rig.hear()
    expect(rig.state().hand && heldAt(rig.state().hand!)).toEqual(at)
    expect(rig.choice()?.hears).toMatchObject({
      t: 'exchange',
      with: '~0',
      back: [0, 4, 10],
      by: [0, 1]
    })
    rig.release(at)
    expect(rig.sends[0]).toMatchObject({
      t: 'exchange',
      with: '~0',
      back: [0, 4, 10],
      by: [0, 1]
    })
    expect(own.has).toEqual([0, 12, 10])
  })
})

it('unsaid.untouched-by-others: a source chip needed by another accepted act returns before the held act can be said', () => {
  const game = seated(2)
  const own = E.player(game, YOU)
  own.has = [0, 1, 0]
  own.chips = 10
  const rig = tableWith(game)
  const into = points(402, 681).find(
    p => placeUnder(rig.lay(), p, true) === 'stacks:~0'
  )!
  rig.pickRed()
  rig.move(into)
  expect(rig.choice()?.hears).toMatchObject({ t: 'exchange', with: '~0' })
  // Another browser holds the same place and actually changes this last red.
  E.swap(game, YOU, 1, '~0')
  rig.hear()
  expect(rig.state().hand).toBeNull()
  expect(rig.held()).toBe(0)
  rig.release(into)
  expect(rig.sends).toEqual([])
})

/** Two colours lie on the cloth, then the owner takes both into one hand. */
function takeCloth(
  rig: ReturnType<typeof tableWith>,
  laid: ('white' | 'red')[] = ['red', 'white']
) {
  const { things } = rig.state()
  const picked = laid.map(kind => stackFromTop(things, YOU, kind, 0)[0])
  rig.table.move(layOut(take(things, picked)), 0)
  const [chip] = chipsIn(rig.state().things, 'cloth')
  const spot = chipSpot(rig.lay(), chip, AT_REST)
  const locations = chipsIn(rig.state().things, 'cloth').map(
    ({ id, spot, from }) => ({ id, spot, from })
  )
  const at = {
    x: spot.x + spot.width / 2,
    y: spot.y + spot.height / 4,
    by: 'mouse' as const,
    id: 1
  }
  expect(rig.touch.down(at)).toBe(true)
  return locations
}
const onCloth = (rig: ReturnType<typeof tableWith>) =>
  chipsIn(rig.state().things, 'cloth').map(({ id, spot, from }) => ({
    id,
    spot,
    from
  }))

describe('cloth.carried-as-one', () => {
  it('chip.back-if-nowhere: restores the entire unsaid bet to its own places when dropped nowhere', () => {
    const rig = tableWith(onSecondRound())
    const before = takeCloth(rig)
    const away = points().find(p => placeUnder(rig.lay(), p, true) === null)!
    rig.move(away)
    expect(rig.held()).toBe(11)
    rig.release(away)
    expect(onCloth(rig)).toEqual(before)
    expect(rig.sends).toEqual([])
  })

  it('chip.back-if-nowhere: cancellation restores the entire unsaid bet to its own places', () => {
    const rig = tableWith(onSecondRound())
    const before = takeCloth(rig)
    rig.move(rig.lay().heap)
    expect(rig.held()).toBe(11)
    rig.touch.cancel(1)
    expect(onCloth(rig)).toEqual(before)
    expect(rig.sends).toEqual([])
  })

  it('chip.back-if-nowhere: choosing your stacks returns all the carried chips there', () => {
    const rig = tableWith(onSecondRound())
    takeCloth(rig)
    const stacks = points(402, 681).find(
      p => placeUnder(rig.lay(), p, true) === `stacks:${YOU}`
    )!
    rig.move(stacks)
    expect(rig.held()).toBe(11)
    rig.release(stacks)
    expect(onCloth(rig)).toEqual([])
    expect(rig.held()).toBe(0)
    expect(worthOf(chipsIn(rig.state().things, 'stacks:me'))).toBe(299)
    expect(rig.sends).toEqual([])
  })

  it('act.forbidden-goes-back-with-why: an incomplete call stays laid out if rejected', () => {
    const game = seated()
    E.deal(game, n => n - 1, 0, '~0')
    const h = game.hand!
    for (const seat of h.seats) E.pick(game, seat.id, seat.down.slice(0, 2))
    E.nextCard(game)
    // Have another person open, then call around the table until it waits for you.
    while (h.seats[h.turn].id === YOU) E.act(game, YOU, { k: 'check' })
    E.act(game, h.seats[h.turn].id, { k: 'raise', to: 4 })
    while (h.seats[h.turn].id !== YOU)
      E.act(game, h.seats[h.turn].id, { k: 'call' })
    const rig = tableWith(game)
    expect(rig.state().table!.options!.call).toBe(4)
    const before = takeCloth(rig, ['white'])
    rig.move(rig.lay().heap)
    expect(rig.choice()).toBeNull()
    rig.release(rig.lay().heap)
    expect(onCloth(rig)).toEqual(before)
    expect(rig.state().why).toEqual({ why: 'more to call', n: 3 })
    expect(rig.sends).toEqual([])
  })

  it('cloth.empties-when-turn-ends: chips held from the cloth go home when another browser ends your turn', () => {
    const game = onSecondRound()
    const rig = tableWith(game)
    takeCloth(rig)
    rig.move(rig.lay().heap)
    expect(rig.held()).toBe(11)
    E.act(game, YOU, { k: 'check' })
    rig.hear()
    expect(rig.state().hand).toBeNull()
    expect(onCloth(rig)).toEqual([])
    expect(rig.held()).toBe(0)
    rig.release(rig.lay().heap)
    expect(rig.sends).toEqual([])
  })
})

it('heap.number-is-the-heap: a payment leaves the chips already there in sight', () => {
  for (const [width, height] of [
    [320, 568],
    [393, 725],
    [1280, 800]
  ]) {
    const l = layoutFor({ width, height }, people)
    for (const n of [4, 28, 80]) {
      const pile = Array.from({ length: n }, (_, spot) => ({
        is: 'chip' as const,
        kind: 'white' as const,
        id: 'white' + spot,
        place: 'heap' as const,
        spot,
        from: null
      }))
      const edge = Math.max(
        ...pile.map(c => {
          const box = chipSpot(l, c, AT_REST)
          return box.x + box.width
        })
      )
      for (const kind of ['red', 'white'] as const) {
        const s = chipSpot(
          l,
          { place: 'fingers', kind, spot: 0 },
          {
            ...AT_REST,
            fingers: { x: l.heap.x, y: l.heap.y, chips: [0, 1, 2], pile }
          }
        )
        expect(s.x).toBeGreaterThan(edge)
        expect(s.x + s.width).toBeLessThanOrEqual(width + 0.01)
      }
    }
  }
})
