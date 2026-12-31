// Whole random evenings, followed thing by thing: where everything lies after every step.
import { describe, expect, it } from 'vitest'
import * as E from '../../src/engine.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { happen } from '../../src/app/things/settle.ts'
import { chipsSaid, type Said } from '../../src/app/things/said.ts'
import {
  chipsIn,
  count,
  isChip,
  unpacked,
  worthOf
} from '../../src/app/things/thing.ts'
import { whose } from '../../src/app/things/place.ts'
import { dice, evening, saidTo, type Evening, type Moment } from './evening.ts'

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
        const pot = table.hand ? E.worth(table.hand.pot) : 0
        const owned = table.players.reduce(
          (sum, p) => sum + E.worth(p.has),
          pot
        )
        expect(worthOf(out)).toBe(owned)
      }
  })
})

it('deal.clockwise-from-the-best-open-hand: the first card off the deck goes to whoever the rules say, and on from there', () => {
  let begins = 0
  for (const { moments } of EVENINGS)
    for (const { act, moved, table } of followed(moments, 'p0')) {
      if (act !== 'card' && act !== 'deal') continue
      const { seats, first } = table.hand!
      const at = seats.findIndex(s => s.id === first)
      const clockwise = [...seats.slice(at), ...seats.slice(0, at)]
        .filter(s => !s.folded)
        .map(s => s.id)
      const dealt = moved.filter(m => m.from === 'deck').map(m => whose(m.to))
      expect(dealt.slice(0, clockwise.length)).toEqual(clockwise)
      if (first !== table.dealer) begins++
    }
  expect(begins).toBeGreaterThan(20)
})

it('end.deck-goes-to-winner: the last all-in card comes from the old dealer before the award', () => {
  const table = E.newTable()
  for (const id of ['a', 'b']) {
    E.sit(table, id, id)
    const player = E.player(table, id)
    player.has = [0, 0, 1]
    player.chips = 1
  }
  E.deal(table, dice(0), 0, 'a')
  for (const seat of table.hand!.seats)
    E.pick(table, seat.id, seat.down.slice(0, 2))
  E.nextCard(table)
  E.nextCard(table)
  const before = saidTo('a', table)
  E.nextCard(table)
  expect(table.dealer).toBe('b')
  const sequence = steps(before, saidTo('a', table))
  expect(sequence.map(s => [s.act, s.table.dealer, s.quiet])).toEqual([
    ['gather', 'a', true],
    ['card', 'a', true],
    ['turn', 'a', true],
    ['win', 'a', true],
    ['deck', 'b', true],
    ['say', 'b', false]
  ])
})
