import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { roomWith } from './exchange-fixture.ts'

function beforeLoan(allIn: boolean) {
  const room = roomWith(
    allIn ? [0, 0, 13] : [4, 8, 20],
    [4, 8, 10],
    E.NONE,
    [4, 8, 10]
  )
  const t = room.t
  const [a, b, c, d] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, a, [a, b])
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    room.take(turn(), { t: 'act', move, no: h.no, n: h.n })
  act({ k: 'raise', to: 3, c: [0, 0, 3] })
  act({ k: 'call', c: [0, 0, 3] })
  E.nextCard(t)
  while (turn() !== b) act({ k: 'check' })
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  expect(E.raiseCanBeCalled(t, a, [0, 0, 9])).toBe(true)
  act({ k: 'raise', to: 9, c: [0, 0, 9] })
  expect(turn()).toBe(b)
  expect(E.owes(t, b)).toMatchObject({
    n: 3,
    c: null,
    change: { who: d, k: 1 }
  })
  return { room, t, h, a, b, c, d, act }
}

test('a loan must not strand the already accepted remaining call, but a deliberate ten can be lent', () => {
  const { room, t, h, b, c, d, act } = beforeLoan(true)
  const total = E.total(t)
  const paper = E.paper(t)
  const five: E.Chips = [0, 0, 5]
  const ten: E.Chips = [0, 0, 10]
  const view = E.view(t, d, () => true)
  expect(E.canLendWithoutStranding(t, 'missing', c, five)).toBe(false)
  expect(E.canLendWithoutStranding(t, d, c, five)).toBe(false)
  expect(E.canLendWithoutStranding(view, d, c, five)).toBe(false)
  expect(E.canLendWithoutStranding(t, d, c, ten)).toBe(true)
  expect(E.canLendWithoutStranding(view, d, c, ten)).toBe(true)
  const message = { t: 'lend', to: c, c: five, i: 'five' }
  const before = room.text()
  expect(() => room.take(d, message)).toThrow('loanchange')
  expect(room.text()).toBe(before)
  expect(E.paper(t)).toEqual(paper)
  expect(room.lastRequestOf[d]).not.toBe(message.i)
  expect(room.take(d, { ...message, c: ten, i: 'ten' })).toBe(true)
  expect(E.owes(t, b)).toMatchObject({ change: { who: c, k: 1 } })
  expect(room.take(b, { t: 'swap', with: c, k: 1 })).toBe(true)
  act({ k: 'call', c: [0, 0, 3] })
  expect(h.due).toBe(true)
  expect(E.total(t)).toEqual(total)
})

test('the same optional loan is legal after the call obligation ends', () => {
  const { room, t, c, d, act } = beforeLoan(true)
  const five: E.Chips = [0, 0, 5]
  expect(E.canLendWithoutStranding(t, d, c, five)).toBe(false)
  act({ k: 'fold' })
  expect(t.hand?.over).toBeTruthy()
  expect(E.canLendWithoutStranding(t, d, c, five)).toBe(true)
  expect(room.take(d, { t: 'lend', to: c, c: five })).toBe(true)
  expect(E.player(t, c).has).toEqual(five)
})

test('an ordinary loan can preserve an actual supported closing recovery', () => {
  const { room, t, h, b, c, d, act } = beforeLoan(false)
  const five: E.Chips = [0, 0, 5]
  expect(E.canLendWithoutStranding(t, d, c, five)).toBe(true)
  expect(room.take(d, { t: 'lend', to: c, c: five })).toBe(true)
  expect(E.owes(t, b, false)).toMatchObject({ n: 3, c: null, change: null })
  expect(E.owes(t, b)?.closing).toBeTruthy()
  act({ k: 'call', c: [0, 1, 0] })
  expect(h.did?.closing).toBeTruthy()
  expect(h.due).toBe(true)
})
