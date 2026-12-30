import { expect, test } from 'vitest'
import * as E from '../../src/engine.ts'
import { labels } from '../../src/app/signs/labels.ts'
import { lit } from '../../src/app/signs/lit.ts'
import { choices } from '../../src/app/signs/choices.ts'
import type { Said } from '../../src/app/things/said.ts'
import { moments } from '../../e2e/moments.ts'
import { dice, saidTo } from './evening.ts'

const turn = (table: E.Table) => table.hand!.seats[table.hand!.turn].id

test.each([300, 60])(
  'first.label-by-name: with Ben starting on %i chips, hide the first-bettor label when betting is over for the hand',
  chips => {
    const table = E.newTable()
    E.sit(table, 'a', 'Ann')
    E.sit(table, 'b', 'Ben')
    // Give Ben a different starting stack to cover one player still having chips.
    const ben = E.player(table, 'b')
    ben.has = [0, 0, chips]
    ben.chips = chips
    E.deal(table, dice(1))
    for (const seat of table.hand!.seats)
      E.pick(table, seat.id, seat.down.slice(0, 2))

    const expectLabels = (visible: boolean) => {
      for (const me of ['a', 'b']) {
        const view = saidTo(me, table)
        const words = labels(view, false)
        expect(words.filter(l => l.word.say === 'first')).toEqual(
          visible
            ? [{ at: 'name', who: view.hand!.lead, word: { say: 'first' } }]
            : []
        )
        if (view.hand!.street && !view.hand!.over)
          expect(words).toContainEqual({
            at: 'strip',
            who: null,
            word: { say: 'round', round: view.hand!.street }
          })
      }
    }

    expectLabels(false) // Before the first betting round.
    E.nextCard(table)
    expectLabels(true)
    while (!table.hand!.due) E.act(table, turn(table), { k: 'check' })
    expectLabels(true) // The pause before the next deal is still part of ordinary betting.
    E.nextCard(table)
    expectLabels(true)
    const bettor = turn(table)
    E.act(table, bettor, { k: 'raise', to: E.options(table, bettor)!.max })
    expectLabels(true) // Someone still has to call the all-in bet.
    E.act(table, turn(table), { k: 'call' })
    expect(table.hand!.faceUp).toBe(true)
    expect(table.hand!.over).toBeNull()
    expect(table.players.filter(p => p.chips).length).toBe(
      chips === 300 ? 0 : 1
    )
    expectLabels(false) // The dealer still has one card to deal, but nobody can bet.
    E.nextCard(table)
    expectLabels(false) // The finished hand has no first bettor either.
  }
)

test('a claimed seat with unseen cards is neither lit nor offered a choice', () => {
  const said = moments.find(m => m.name === 'Choose two to show')!.view as Said
  const other = said.hand!.seats.find(s => s.id !== said.me)!.id
  const waiting = { ...said, skipIn: { [other]: 0 } }
  expect(lit(waiting, false)).not.toContain(other)
  expect(lit({ ...waiting, skipIn: {} }, false)).toContain(other)
  const own = {
    ...said,
    hand: {
      ...said.hand!,
      seats: said.hand!.seats.map(s =>
        s.id === said.me ? { ...s, down: [null, null, null, null] } : s
      )
    }
  }
  expect(lit(own, false)).not.toContain(said.me)
})

test('button.each-is-sayable: a capped maximum bet shows Bet or Raise and only an empty stack shows All in', () => {
  const said = structuredClone(
    moments.find(m => m.name === 'Round 2, your turn, nobody has bet')!
      .view as Said
  )
  const me = said.players.find(p => p.id === said.me)!
  me.has = [8, 16, 21]
  me.chips = 581
  said.options!.max = 299
  const right = () =>
    choices({ table: said, quiet: false, things: [] }).find(
      c => c.side === 'right'
    )!.says
  expect(right()).toEqual({ is: 'bet', n: 299 })
  said.hand!.high = 10
  said.options!.call = 10
  expect(right()).toEqual({ is: 'raise', from: 10, to: 299 })
  said.options!.max = 581
  expect(right()).toEqual({ is: 'all in', n: 581 })
})
