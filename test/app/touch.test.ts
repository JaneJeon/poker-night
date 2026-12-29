// Taking, carrying and putting down, with a hand that goes where the layout says things lie.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { worth } from '../../src/engine.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { chipSpot, spotOf, type Point } from '../../src/app/layout/spot.ts'
import { moments, type MomentName } from '../../src/app/situations/moments.ts'
import { aroundOf } from '../../src/app/state/around.ts'
import { togglePeek } from '../../src/app/state/peek.ts'
import { createTable } from '../../src/app/state/play.ts'
import { seatedAround } from '../../src/app/table/Table.tsx'
import type { Say } from '../../src/app/talk/talk.ts'
import { dropButton } from '../../src/app/signs/buttons.ts'
import { outlines } from '../../src/app/signs/outlines.ts'
import { bet, stackFromTop } from '../../src/app/things/hand.ts'
import type { ChipPlace } from '../../src/app/things/place.ts'
import {
  cardsIn,
  chipsIn,
  count,
  worthOf,
  type Kind
} from '../../src/app/things/thing.ts'
import { createTouch, type Pointer } from '../../src/app/touch/touch.ts'

const ME = 'p0'
const found = moments()

/** You at a table at this moment, with a finger or a mouse. */
function sitAt(name: MomentName, by: Pointer['by'], width = 440) {
  const table = createTable()
  table.hear(found.get(name)!)
  const people = seatedAround(table.store.getState().table)
  const layout = layoutFor({ width, height: 728 }, people)
  const said: Say[] = []
  const touch = createTouch({
    table,
    layout: () => layout,
    say: say => said.push(say)
  })
  const state = () => table.store.getState()
  const chips = (place: ChipPlace) => count(chipsIn(state().things, place))
  const at = ({ x, y }: Point): Pointer => ({ id: 1, by, x, y })
  /** The middle of the face of the top chip of a stack. */
  const top = (kind: Kind, stack = 0): Point => {
    const [chip] = stackFromTop(state().things, ME, kind, stack)
    const spot = spotOf(layout, chip, aroundOf(state(), chip))
    return { x: spot.x + spot.width / 2, y: spot.y + spot.height * 0.45 }
  }
  const over = (place: ChipPlace): Point => {
    const spot = chipSpot(
      layout,
      { place, kind: 'white', spot: 0 },
      aroundOf(state(), null)
    )
    const above = by === 'finger' ? 54 : 0
    return { x: spot.x + spot.width / 2, y: spot.y + spot.height / 2 + above }
  }
  const card = (id: string): Point => {
    const c = state().things.find(t => t.id === id)!
    const spot = spotOf(layout, c, aroundOf(state(), null))
    return { x: spot.x + 8, y: spot.y + 20 }
  }
  return { table, touch, state, chips, at, top, over, card, said, layout }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('a finger on your stacks', () => {
  it('finger.touch-brings-one: the top chip comes up at once', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const before = t.chips(`stacks:${ME}`)
    t.touch.down(t.at(t.top('white')))
    expect(t.chips('fingers')).toEqual([0, 0, 1])
    expect(worth(t.chips(`stacks:${ME}`))).toBe(worth(before) - 1)
  })

  it('finger.deeper-brings-more: everything above the deepest point comes along', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const from = t.top('white')
    t.touch.down(t.at(from))
    t.touch.move(t.at({ x: from.x, y: from.y + 12 }))
    expect(t.chips('fingers')).toEqual([0, 0, 2])
    t.touch.move(t.at({ x: from.x, y: from.y + 12 + 7 * 2 }))
    expect(t.chips('fingers')).toEqual([0, 0, 4])
  })

  it('finger.only-deepest-counts: going up again lifts them and gives none back', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const from = t.top('white')
    t.touch.down(t.at(from))
    t.touch.move(t.at({ x: from.x, y: from.y + 26 }))
    t.touch.move(t.at({ x: from.x, y: from.y - 10 }))
    expect(t.chips('fingers')).toEqual([0, 0, 4])
    expect(t.state().hand!.moved).toBe(true)
  })

  it('finger.holding-still-changes-nothing: however long it rests', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    t.touch.down(t.at(t.top('white')))
    vi.advanceTimersByTime(10_000)
    expect(t.chips('fingers')).toEqual([0, 0, 1])
  })

  it('finger.takes-from-one-stack: below its bottom chip nothing more comes', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const high = stackFromTop(t.state().things, ME, 'white', 0).length
    const from = t.top('white')
    t.touch.down(t.at(from))
    for (let y = from.y; y < 728; y += 5) t.touch.move(t.at({ x: from.x, y }))
    expect(t.chips('fingers')).toEqual([0, 0, high])
  })

  it('finger.let-go-on-stack-is-back: several gripped and let go are back in the stack', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const before = t.state().things
    const from = t.top('white')
    const deep = { x: from.x, y: from.y + 26 }
    t.touch.down(t.at(from))
    t.touch.move(t.at(deep))
    t.touch.up(t.at(deep))
    expect(t.state().things).toEqual(before)
  })

  it('finger.tap-lays-out: on your turn a tap lays a chip on the cloth', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const from = t.top('white')
    t.touch.down(t.at(from))
    t.touch.up(t.at(from))
    expect(t.chips('cloth')).toEqual([0, 0, 1])
  })

  it('finger.fast-taps-all-count: five quick taps lay out five, if five may be bet', () => {
    const t = sitAt('your turn, a bet to call', 'finger')
    const before = worth(t.chips('cloth'))
    for (let i = 0; i < 5; i++) {
      const from = t.top('white')
      t.touch.down(t.at(from))
      t.touch.up(t.at(from))
      vi.advanceTimersByTime(60)
    }
    expect(worth(t.chips('cloth'))).toBe(before + 5)
  })

  it('finger.wobble-is-not-a-move: a small shift still lays it out', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const from = t.top('white')
    t.touch.down(t.at(from))
    t.touch.move(t.at({ x: from.x + 6, y: from.y + 6 }))
    expect(t.state().hand!.moved).toBe(false)
    t.touch.up(t.at(from))
    expect(t.chips('cloth')).toEqual([0, 0, 1])
  })

  it('finger.one-hand: a second finger does nothing', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    t.touch.down(t.at(t.top('white')))
    t.touch.down({ ...t.at(t.top('red')), id: 2 })
    t.touch.up({ ...t.at(t.top('red')), id: 2 })
    expect(t.chips('fingers')).toEqual([0, 0, 1])
  })

  it('finger.cloth-tap-gives-one-back: to the stack it came from', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const before = t.state().things
    const from = t.top('white')
    t.touch.down(t.at(from))
    t.touch.up(t.at(from))
    const { y, x } = t.over('cloth')
    t.touch.down(t.at({ x, y: y - 54 }))
    t.touch.up(t.at({ x, y: y - 54 }))
    expect(t.state().things).toEqual(before)
  })
})

describe('carrying chips', () => {
  for (const by of ['finger', 'mouse'] as const) {
    it(`chip.back-if-nowhere: they go back to the stack they came from (${by})`, () => {
      const t = sitAt('your turn, nothing bet', by)
      const before = t.state().things
      t.touch.move(t.at(t.top('white')))
      t.touch.down(t.at(t.top('white')))
      t.touch.move(t.at({ x: 220, y: 300 }))
      expect(worthOf(chipsIn(t.state().things, 'fingers'))).toBe(1)
      t.touch.move(t.at({ x: 5, y: 400 }))
      t.touch.up(t.at({ x: 5, y: 400 }))
      expect(t.state().things).toEqual(before)
    })

    it(`cloth.to-spot-says-it: chips put on the heap are a bet, and lie on your bet spot (${by})`, () => {
      const t = sitAt('your turn, nothing bet', by)
      t.touch.move(t.at(t.top('white')))
      t.touch.down(t.at(t.top('white')))
      t.touch.move(t.at(t.over('heap')))
      t.touch.up(t.at(t.over('heap')))
      expect(t.chips(`bet:${ME}`)).toEqual([0, 0, 1])
      expect(t.said).toMatchObject([
        { t: 'act', move: { k: 'raise', to: 1, c: [0, 0, 1] } }
      ])
    })
  }

  it('drag.is-the-thing: what is carried has left its place and is under the hand', () => {
    const t = sitAt('your turn, nothing bet', 'mouse')
    const ids = t.state().things.length
    t.touch.move(t.at(t.top('white')))
    t.touch.down(t.at(t.top('white')))
    t.touch.move(t.at({ x: 200, y: 200 }))
    const [chip] = chipsIn(t.state().things, 'fingers')
    const spot = spotOf(t.layout, chip, aroundOf(t.state(), chip))
    expect(t.state().things.length).toBe(ids)
    expect(spot.x + spot.width / 2).toBeCloseTo(200)
    expect(spot.y + spot.height / 2).toBeCloseTo(200)
  })
})

describe('your cloth and paid bet', () => {
  it('pile.outline-says-which: the preview of a held raise is the action actually said on release', () => {
    const t = sitAt('your turn, a bet to call', 'finger')
    const red = t.top('red')
    t.touch.down(t.at(red))
    t.touch.up(t.at(red))
    const staged = chipsIn(t.state().things, 'cloth', 'red')[0]
    const box = spotOf(t.layout, staged, aroundOf(t.state(), staged))
    const start = t.at({ x: box.x + box.width / 2, y: box.y + box.height / 2 })
    t.touch.down(start)
    const over = t.at(t.over(`bet:${ME}`))
    t.touch.move(over)
    const preview = dropButton(t.state())
    expect(preview?.is).toBe('raise')
    t.touch.up(over)
    expect(t.said).toEqual([preview?.says])
  })

  it('bet.said-goes-to-spot: what you lay out fills its outline, and a call moves the same chips into your paid bet', () => {
    const t = sitAt('your turn, a bet to call', 'finger')
    const [outline] = outlines(t.state().table!, t.state().things).filter(
      o => o.of === 'chips' && o.place === 'cloth'
    )
    expect(outline).toMatchObject({ chips: [0, 0, 4] })
    const promised = [0, 1, 2, 3].map(spot =>
      chipSpot(
        t.layout,
        { place: 'cloth', kind: 'white', spot },
        aroundOf(t.state(), null)
      )
    )
    for (let i = 0; i < 4; i++) {
      const from = t.top('white')
      t.touch.down(t.at(from))
      t.touch.up(t.at(from))
    }
    const laid = chipsIn(t.state().things, 'cloth')
    const lie = laid
      .map(c => spotOf(t.layout, c, aroundOf(t.state(), c)))
      .sort((a, b) => a.z - b.z)
    expect(lie).toEqual(promised)
    const before = t.state().things
    const said = bet(before, ME)
    for (const c of laid) {
      const paid = said.find(t => t.id === c.id)!
      expect(paid.place).toBe(`bet:${ME}`)
      const from = spotOf(t.layout, c, aroundOf(t.state(), c))
      const to = spotOf(t.layout, paid, aroundOf(t.state(), paid))
      expect(to.width).toBe(from.width)
      expect(to.x !== from.x || to.y !== from.y).toBe(true)
    }
    expect(said.filter(c => !laid.some(l => l.id === c.id))).toEqual(
      before.filter(c => !laid.some(l => l.id === c.id))
    )
  })
  it('cloth.carried-as-one: a mixed red and white remain separate and above the finger', () => {
    const t = sitAt('your turn, a bet to call', 'finger')
    for (const kind of ['red', 'white'] as const) {
      const from = t.top(kind)
      t.touch.down(t.at(from))
      t.touch.up(t.at(from))
    }
    expect(t.chips('cloth')).toEqual([0, 1, 1])
    const red = chipsIn(t.state().things, 'cloth', 'red')[0]
    const start = spotOf(t.layout, red, aroundOf(t.state(), red))
    const from = t.at({
      x: start.x + start.width / 2,
      y: start.y + start.height / 2
    })
    t.touch.down(from)
    const point = t.at({ x: 220, y: 360 })
    t.touch.move(point)
    const held = chipsIn(t.state().things, 'fingers')
    expect(held.map(c => c.kind).sort()).toEqual(['red', 'white'])
    const boxes = held
      .map(c => spotOf(t.layout, c, aroundOf(t.state(), c)))
      .sort((a, b) => a.x - b.x)
    expect(boxes[0].x + boxes[0].width).toBeLessThan(boxes[1].x)
    expect(boxes.every(b => b.y + b.height < point.y)).toBe(true)
  })
})

describe('choosing two', () => {
  it('card.face-after-landing: a card that has not landed cannot be selected', () => {
    const t = sitAt('four dealt', 'finger')
    const first = cardsIn(t.state().things, `hand:${ME}`)[0]
    t.table.store.setState({ quiet: true })
    expect(t.touch.down(t.at(t.card(first.id)))).toBe(false)
    expect(cardsIn(t.state().things, 'spots')).toHaveLength(0)
  })
  const four = (t: ReturnType<typeof sitAt>) =>
    cardsIn(t.state().things, `hand:${ME}`)

  it('pick.tap-does-the-same: a tap lays a card in the first free spot, another brings it back to its own place', () => {
    const t = sitAt('four dealt', 'finger')
    const before = t.state().things
    const [, , third] = four(t)
    const tap = () => {
      t.touch.down(t.at(t.card(third.id)))
      t.touch.up(t.at(t.card(third.id)))
    }
    tap()
    expect(cardsIn(t.state().things, 'spots')).toMatchObject([
      { id: third.id, spot: 0 }
    ])
    tap()
    expect(t.state().things).toEqual(before)
  })

  it('pick.others-hold-still: when a card leaves, the other three stay', () => {
    const t = sitAt('four dealt', 'finger')
    const [first, ...others] = four(t)
    t.touch.down(t.at(t.card(first.id)))
    t.touch.up(t.at(t.card(first.id)))
    expect(four(t)).toEqual(others)
  })

  it('pick.third-card-stays: with both spots full it stays in the hand', () => {
    const t = sitAt('four dealt', 'finger')
    for (const card of four(t).slice(0, 3)) {
      t.touch.down(t.at(t.card(card.id)))
      t.touch.up(t.at(t.card(card.id)))
    }
    expect(cardsIn(t.state().things, 'spots').length).toBe(2)
  })
})

describe('looking at the hidden cards', () => {
  it('peek.near-edges-together: a pull leaves all hidden cards in their place, and flattens on release', () => {
    const t = sitAt('your turn, nothing bet', 'finger')
    const hidden = cardsIn(t.state().things, `hidden:${ME}`)
    const original = hidden.map(c => [c.id, c.place, c.spot, c.up])
    expect(hidden).toHaveLength(2)
    const from = t.card(hidden[0].id)
    expect(t.touch.down(t.at(from))).toBe(true)
    expect(t.state().hand?.grip.is).toBe('peek')
    t.touch.move(t.at({ x: from.x, y: from.y - 80 }))
    expect(t.state().peek).toBeGreaterThan(0.5)
    expect(
      cardsIn(t.state().things, `hidden:${ME}`).map(c => [
        c.id,
        c.place,
        c.spot,
        c.up
      ])
    ).toEqual(original)
    t.touch.up(t.at({ x: from.x, y: from.y - 80 }))
    expect(t.state().peek).toBe(0)
    expect(t.said).toEqual([])
  })

  it('a tap holds the corners up until the next tap or the same keyboard action', () => {
    const t = sitAt('your turn, nothing bet', 'mouse')
    const point = t.card(cardsIn(t.state().things, `hidden:${ME}`)[0].id)
    t.touch.down(t.at(point))
    t.touch.up(t.at(point))
    expect(t.state().peek).toBe(1)
    expect(togglePeek(t.table)).toBe(true)
    expect(t.state().peek).toBe(0)
    expect(togglePeek(t.table)).toBe(true)
    t.touch.down(t.at(point))
    t.touch.up(t.at(point))
    expect(t.state().peek).toBe(0)
  })

  it('a browser that did not receive the hidden cards cannot turn up their edges', () => {
    const t = sitAt('your turn, nothing bet', 'mouse')
    t.table.store.setState({
      things: t
        .state()
        .things.map(c =>
          c.is === 'card' && c.place === `hidden:${ME}`
            ? { ...c, face: null }
            : c
        )
    })
    expect(togglePeek(t.table)).toBe(false)
    const point = t.card(cardsIn(t.state().things, `hidden:${ME}`)[0].id)
    expect(t.touch.down(t.at(point))).toBe(false)
    expect(t.state().peek).toBe(0)
  })
})
