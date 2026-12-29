// @vitest-environment jsdom
import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { roomWith } from './exchange-fixture.ts'
import {
  drag,
  pointer,
  held,
  open,
  wait
} from './legacy-quote-client-fixture.ts'

function beforeLoan(raised = true) {
  const room = roomWith([0, 0, 13], [4, 8, 10], [4, 8, 10], E.NONE)
  const t = room.t
  const [a, b, d, c] = t.players.map(p => p.id)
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
  if (raised) act({ k: 'raise', to: 9, c: [0, 0, 9] })
  return { room, t, d, c, act }
}

const why = 'That would leave a call without change'
const stocks = () =>
  [...document.querySelectorAll('.me .slot[data-col^=w] g.c')].map(g =>
    g.getAttribute('data-id')
  )
async function carry(y: number) {
  const source = document.querySelector('.me .slot[data-col=w0]')!
  drag.down(pointer(120, y, source))
  drag.move(pointer(640, 140))
  await wait()
}
const release = () => drag.end(pointer(640, 140))

test('a five-white loan cannot strand the call but the actual ten-white loan can', async () => {
  const { room, t, d, c } = beforeLoan()
  const wire = await open(room)
  const before = room.text()
  const own = stocks()
  expect(E.canLendWithoutStranding(t, d, c, [0, 0, 5])).toBe(false)
  await carry(600)
  expect(held()?.textContent).toBe(why)
  expect(document.querySelector('.rival[data-id="3"] [data-aim]')).toBeNull()
  release()
  await wait()
  expect(wire.messages.filter(m => m.t === 'lend')).toEqual([])
  expect(room.text()).toBe(before)
  expect(stocks()).toEqual(own)
  await carry(625)
  expect(held()?.textContent).toContain('Lend 10')
  release()
  const message = wire.messages.find(m => m.t === 'lend')!
  expect(message).toMatchObject({ to: c, c: [0, 0, 10] })
  expect(room.take(d, message)).toBe(true)
  wire.view(room, message.i)
  await wait()
  expect(E.player(t, c).has).toEqual([0, 0, 10])
})

test('a stale offered loan refused by the real Room returns the same held chips', async () => {
  const { room, t, d, c, act } = beforeLoan(false)
  const wire = await open(room)
  const own = stocks()
  await carry(600)
  expect(held()?.textContent).toContain('Lend 5')
  act({ k: 'raise', to: 9, c: [0, 0, 9] })
  const before = room.text()
  release()
  const message = wire.messages.find(m => m.t === 'lend')!
  expect(message).toMatchObject({ to: c, c: [0, 0, 5] })
  expect(() => room.take(d, message)).toThrow('loanchange')
  wire.receive({ no: 'loanchange' })
  wire.view(room)
  await wait()
  expect(document.querySelector('.me .why')?.textContent).toBe(why)
  expect(E.player(t, c).has).toEqual(E.NONE)
  expect(room.text()).toBe(before)
  expect(stocks()).toEqual(own)
})
