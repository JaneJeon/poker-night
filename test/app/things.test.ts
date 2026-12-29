// Whole random evenings, followed thing by thing: where everything lies after every step.
import { describe, expect, it } from 'vitest'
import { paidHeapRoom } from '../heap-exchange-fixture.ts'
import {
  act,
  deal,
  leave,
  newTable,
  nextCard,
  pick,
  plus,
  quit,
  sit,
  worth
} from '../../src/engine.ts'
import { steps } from '../../src/app/pace/steps.ts'
import {
  dice,
  saidTo,
  evening,
  type Evening,
  type Moment
} from '../../src/app/situations/evening.ts'
import { happen, settle } from '../../src/app/things/settle.ts'
import { betsOf, chipsSaid, type Said } from '../../src/app/things/said.ts'
import {
  chipsIn,
  count,
  isChip,
  unpacked,
  worthOf
} from '../../src/app/things/thing.ts'

const EVENINGS = Array.from({ length: 60 }, (_, seed) => {
  const e: Evening = { seed, people: 2 + (seed % 3), hands: 4 }
  return { ...e, moments: [...evening(e)] }
})

/** Every step of an evening as one person sees it, with where everything lies after it. `done` is false while chips are still being
 * stacked for it. */
function* followed(moments: Moment[], me: string) {
  let things = unpacked()
  let was: Said | null = null
  for (const moment of moments) {
    const now = moment(me)
    for (const step of steps(was, now)) {
      const happened = happen(things, step.table, step.act)
      for (const settled of happened) {
        things = settled.things
        yield { ...step, ...settled, done: settled === happened.at(-1) }
      }
    }
    was = now
  }
}

describe('things', () => {
  it('chip.one-place: every chip and card is there once, in a spot of its own', () => {
    const ids = unpacked()
      .map(t => t.id)
      .join()
    for (const { moments } of EVENINGS)
      for (const { things } of followed(moments, 'p0')) {
        const spots = things.map(t =>
          [t.place, isChip(t) ? t.kind : 'card', t.spot].join('/')
        )
        expect(things.map(t => t.id).join()).toBe(ids)
        expect(new Set(spots).size).toBe(spots.length)
      }
  })

  it('chip.only-listed-moves: nothing moves in a way the model does not list', () => {
    for (const { seed, moments } of EVENINGS)
      for (const me of ['p0', 'p1'])
        for (const { act, faults } of followed(moments, me))
          expect({ seed, act, faults }).toEqual({ seed, act, faults: [] })
  })

  it('chip.count-is-constant: each place holds the chips the table says, and together they are what everyone has', () => {
    for (const { moments } of EVENINGS)
      for (const { things, table, act, done } of followed(moments, 'p0')) {
        if (!done) continue
        for (const [place, chips] of chipsSaid(table, things, act))
          expect({ place, chips: count(chipsIn(things, place)) }).toEqual({
            place,
            chips
          })
        const out = things.filter(isChip).filter(c => c.place !== 'case')
        const pot = table.hand ? worth(table.hand.pot) : 0
        const owned = table.players.reduce((sum, p) => sum + worth(p.has), pot)
        expect(worthOf(out)).toBe(owned)
      }
  })
})

describe.each([
  'before a hand',
  'after a hand',
  'late in a hand',
  'with chips in the heap'
] as const)('free.chips-to-case %s', when => {
  it('the exchanged chips land before the freed place is put away', () => {
    const table = newTable()
    for (const id of ['a', 'b', 'c']) sit(table, id, id)
    const late = when === 'late in a hand' || when === 'with chips in the heap'
    if (!late) sit(table, 'd', 'd')
    if (when !== 'before a hand') deal(table, dice(42))
    if (when === 'after a hand') {
      quit(table, 'b')
      quit(table, 'c')
      quit(table, 'd')
    }
    if (when === 'with chips in the heap') {
      for (const seat of table.hand!.seats)
        pick(table, seat.id, seat.down.slice(0, 2))
      nextCard(table)
      while (!table.hand!.due)
        act(table, table.hand!.seats[table.hand!.turn].id, { k: 'check' })
      nextCard(table)
      act(table, table.hand!.seats[table.hand!.turn].id, {
        k: 'raise',
        to: 10,
        c: [0, 1, 0]
      })
      while (!table.hand!.due)
        act(table, table.hand!.seats[table.hand!.turn].id, {
          k: 'call',
          c: [0, 1, 0]
        })
      nextCard(table)
    }
    if (late) sit(table, 'd', 'd')
    const before = saidTo('a', table)
    const first = settle(unpacked(), before, 'look').things
    leave(table, 'd')
    const after = saidTo('a', table)
    const returned = table.putAway.find(p => p.name === 'd')!.has
    const caseBefore = count(chipsIn(first, 'case'))
    const moves = steps(before, after)
    const acts = ['exchange', 'free', 'say']
    if (when === 'after a hand') acts.unshift('tidy')
    expect(moves.map(s => s.act)).toEqual(acts)
    let things = first
    for (const s of moves) {
      for (const result of happen(things, s.table, s.act)) {
        expect(result.faults).toEqual([])
        things = result.things
      }
      if (s.act === 'exchange') {
        expect(worthOf(chipsIn(things, 'stacks:d'))).toBe(
          when === 'after a hand' ? 299 : 300
        )
        expect(count(chipsIn(things, 'stacks:d'))).toEqual(returned)
        expect(count(chipsIn(things, 'case'))).toEqual(caseBefore)
        expect(s.table.players).toHaveLength(4)
      }
      if (s.act === 'free') {
        expect(worthOf(chipsIn(things, 'stacks:d'))).toBe(0)
        expect(count(chipsIn(things, 'case'))).toEqual(
          plus(caseBefore, returned)
        )
        expect(s.table.players).toHaveLength(3)
      }
    }
  })
})

for (const seed of [5529, 28824] as const) {
  it(`exchange.from-real-chips: seed ${seed} keeps the paid chips through playback`, () => {
    const { room, token, id } = paidHeapRoom(seed)
    const before = structuredClone(saidTo('a', room.t))
    const paid = [...betsOf(before)].filter(([place]) => place !== 'heap')
    room.take(token, {
      t: 'exchange',
      from: id,
      seq: room.said(token)!.exchangeSeq!,
      with: 'pot',
      c: [0, 0, 10],
      back: [0, 1, 0],
      no: room.t.hand!.no,
      i: 'heap'
    })
    const after = structuredClone(saidTo('a', room.t))
    const played = [...followed([() => before, () => after], 'a')]
    const exchange = played.filter(step => step.act === 'exchange')
    expect(exchange.length).toBeGreaterThan(0)
    for (const step of exchange) {
      for (const [place, mix] of paid)
        expect(count(chipsIn(step.things, place))).toEqual(mix)
      expect(step.faults).toEqual([])
    }
    expect(count(chipsIn(played.at(-1)!.things, 'heap'))).toEqual(
      betsOf(after).get('heap')
    )
  })
}
