import { afterEach, expect, test, vi } from 'vitest'
import * as E from '../../src/engine.ts'
import { packed, sourceFor } from '../../src/stack-layout.ts'
import { Room } from '../../src/room.ts'
import { layOut, stackFromTop, take } from '../../src/app/things/hand.ts'
import { steps } from '../../src/app/pace/steps.ts'
import { labels } from '../../src/app/signs/labels.ts'
import type { Said } from '../../src/app/things/said.ts'
import { happen, settle } from '../../src/app/things/settle.ts'
import {
  chipsIn,
  count,
  isChip,
  unpacked,
  type Things
} from '../../src/app/things/thing.ts'
import type { ChipPlace } from '../../src/app/things/place.ts'
import { createTable } from '../../src/app/state/play.ts'
import { listen } from '../../src/app/sound/listen.ts'
import type { Sound } from '../../src/app/sound/sound.ts'
import { layoutFor } from '../../src/app/layout/layout.ts'
import { roomWith } from '../exchange-fixture.ts'

// Same generated hand as the core's last-round nine-white price regression.
function beforeThirdRaise() {
  const room = roomWith([2, 5, 32], [4, 18, 8], [0, 4, 8], [8, 7, 10])
  const t = room.t
  const [giver, needs, raiser, first] = t.players.map(p => p.id)
  E.deal(t, () => 0, 0, giver)
  const h = t.hand!
  for (const s of h.seats) E.pick(t, s.id, s.down.slice(0, 2))
  E.nextCard(t)
  const turn = () => h.seats[h.turn].id
  const act = (move: E.Move) =>
    expect(room.take(turn(), { t: 'act', move, no: h.no, n: h.n })).toBe(true)
  while (!h.due) act({ k: 'check' })
  E.nextCard(t)
  while (turn() !== giver) act({ k: 'check' })
  act({ k: 'raise', to: 1, c: [0, 0, 1] })
  while (!h.due) act({ k: 'call', c: [0, 0, 1] })
  E.nextCard(t)
  while (turn() !== needs) act({ k: 'check' })
  act({ k: 'raise', to: 6, c: [0, 0, 6] })
  expect(turn()).toBe(raiser)
  expect(room.take(raiser, { t: 'swap', with: giver, k: 1 })).toBe(true)
  return { room, t, h, giver, needs, raiser, first, act, turn }
}

function oldClosingRoom(price = 9, payment: E.Chips = [0, 0, 9]) {
  const { room, t, h, giver, needs, raiser, first } = beforeThirdRaise()
  // The older writer accepted this price. The new optional-price guard must
  // reject it, but a saved room at that price can still complete the call.
  if (price === 9) expect(E.raiseCanBeCalled(t, raiser, payment)).toBe(false)
  const p = E.player(t, raiser)
  const s = h.seats.find(s => s.id === raiser)!
  p.has = E.plus(p.has, payment, -1)
  p.chips = E.worth(p.has)
  p.columns = packed(p.has)
  h.pot = E.plus(h.pot, payment)
  Object.assign(s, {
    bet: price,
    paid: s.paid + price,
    put: payment,
    acted: true,
    last: { k: 'raise', n: price, allin: false }
  })
  h.high = price
  h.by = raiser
  h.turn = h.seats.findIndex(s => s.id === first)
  h.n++
  h.did = {
    ...s.last!,
    id: raiser,
    bet: price,
    c: payment,
    back: E.NONE,
    put: payment
  }
  const loaded = new Room({ text: room.text(), v: 2, heard: {} })
  expect(loaded.take(first, { t: 'swap', with: giver, k: 1 })).toBe(true)
  for (const id of [first, giver])
    expect(
      loaded.take(id, {
        t: 'act',
        move: { k: 'call', c: payment },
        no: h.no,
        n: loaded.t.hand!.n
      })
    ).toBe(true)
  return { room: loaded, needs, giver, raiser, first }
}

const on = (things: Things, place: ChipPlace) => count(chipsIn(things, place))
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the saved last call gathers named spots, exchanges, pays three, and awards once', () => {
  const { room, needs, giver, raiser, first } = oldClosingRoom()
  const h = room.t.hand!
  const ids = [needs, giver, raiser, first]
  const before = ids.map(id => structuredClone(room.said(id)!))
  const message = {
    t: 'act',
    move: {
      k: 'call',
      c: [0, 1, 0],
      source: sourceFor(
        E.columnsOf(room.t, needs),
        { r0: 1 },
        room.stackGeneration
      )
    },
    no: h.no,
    n: h.n,
    i: 'close-old-price'
  }
  expect(room.take(needs, message)).toBe(true)
  expect(room.take(needs, message)).toBe(false)
  const after = ids.map(id => structuredClone(room.said(id)!))
  const award = h.over!.win
  expect(h.over!.got[award]).toEqual([0, 1, 34])
  for (const [i, was] of before.entries()) {
    const now = after[i]
    expect(now.hand!.closedCall?.closing?.payment).toEqual([0, 0, 3])
    const story = steps(was, now)
    expect(story.map(s => s.act)).toEqual([
      'gather',
      'exchange',
      'bet',
      'gather',
      'turn',
      'win',
      'say'
    ])
    let things = settle(unpacked(), was, 'look').things
    const selected = stackFromTop(things, needs, 'red', 0)[0]
    if (was.me === needs) things = layOut(take(things, [selected]))
    let previous: Said = was
    const paths = [
      [27, [0, 0, 35], [0, 0, 6]],
      [11, [0, 1, 25], [0, 0, 6]],
      [3, [0, 1, 25], [0, 0, 9]],
      [9, [0, 1, 34], E.NONE]
    ] as const
    for (const [j, scene] of story.entries()) {
      const result = happen(
        things,
        scene.table,
        scene.act,
        undefined,
        previous
      ).at(-1)!
      previous = scene.table
      expect(result.faults).toEqual([])
      const moved = result.moved.filter(m => !m.id.startsWith('card'))
      if (j < paths.length) {
        const [length, heap, paid] = paths[j]
        expect(moved).toHaveLength(length)
        expect(on(result.things, 'heap')).toEqual(heap)
        expect(on(result.things, `bet:${needs}`)).toEqual(paid)
      }
      if (j === 0)
        expect(
          labels(scene.table, true).filter(
            l => l.at === 'bet' && l.who !== needs
          )
        ).toEqual([])
      if (j === 0)
        expect(
          moved.every(
            m =>
              ids
                .filter(id => id !== needs)
                .some(id => m.from === `bet:${id}`) && m.to === 'heap'
          )
        ).toBe(true)
      if (j === 1)
        expect(new Set(moved.map(m => `${m.from}>${m.to}`))).toEqual(
          new Set([
            `${was.me === needs ? 'cloth' : `stacks:${needs}`}>heap`,
            `heap>stacks:${needs}`
          ])
        )
      if (j === 1)
        expect(moved.some(m => m.id === selected.id && m.to === 'heap')).toBe(
          true
        )
      if (j === 2)
        expect(
          moved.every(
            m => m.from === `stacks:${needs}` && m.to === `bet:${needs}`
          )
        ).toBe(true)
      things = result.things
    }
    expect(on(things, `stacks:${needs}`)).toEqual([4, 17, 7])
    expect(on(things, `won:${award}`)).toEqual([0, 1, 34])
    expect(steps(null, now).map(s => s.act)).toEqual(['look'])
    expect(steps(now, now).map(s => s.act)).toEqual(['say'])
  }
  vi.useFakeTimers()
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  const played: Sound[] = []
  const table = createTable()
  const layout = layoutFor({ width: 1470, height: 800 }, ids)
  const leave = listen(table.store, () => layout, {
    wake: vi.fn(),
    hush: vi.fn(),
    play: s => void played.push(s)
  })
  table.hear(before[0])
  vi.runAllTimers()
  table.hear(after[0])
  vi.runAllTimers()
  const contacts = played
    .flatMap(s => s.things)
    .filter(id =>
      table.store.getState().things.some(t => t.id === id && isChip(t))
    )
  expect(contacts).toHaveLength(27 + 11 + 3 + 9 + 35)
  played.length = 0
  table.hear(after[0], false)
  vi.runAllTimers()
  expect(played).toEqual([])
  leave()
})

test('a closing call carries the two actually selected red chips on different paths', () => {
  const { room, needs } = oldClosingRoom(19, [0, 1, 9])
  const before = structuredClone(room.said(needs)!)
  let things = settle(unpacked(), before, 'look').things
  const exchangeRed = stackFromTop(things, needs, 'red', 0)[0]
  const paymentRed = stackFromTop(things, needs, 'red', 1)[0]
  things = layOut(take(things, [exchangeRed, paymentRed]))
  const h = room.t.hand!
  expect(
    room.take(needs, {
      t: 'act',
      move: {
        k: 'call',
        c: [0, 2, 0],
        source: sourceFor(
          E.columnsOf(room.t, needs),
          { r0: 1, r1: 1 },
          room.stackGeneration
        )
      },
      no: h.no,
      n: h.n
    })
  ).toBe(true)
  expect(h.did?.closing?.exchange.source).toEqual({ r0: 1 })
  expect(h.did?.closing?.paymentSource).toEqual({ r1: 1, w0: 3 })
  const now = structuredClone(room.said(needs)!)
  const story = steps(before, now)
  expect(story.map(s => s.act)).toEqual([
    'gather',
    'exchange',
    'bet',
    'gather',
    'turn',
    'win',
    'say'
  ])
  let previous: Said = before
  for (const [i, scene] of story.entries()) {
    const result = happen(
      things,
      scene.table,
      scene.act,
      undefined,
      previous
    ).at(-1)!
    expect(result.faults).toEqual([])
    if (i === 1) {
      expect(result.moved).toContainEqual({
        id: exchangeRed.id,
        from: 'cloth',
        to: 'heap'
      })
      expect(result.things.find(c => c.id === paymentRed.id)?.place).toBe(
        'cloth'
      )
    }
    if (i === 2)
      expect(result.moved).toContainEqual({
        id: paymentRed.id,
        from: 'cloth',
        to: `bet:${needs}`
      })
    things = result.things
    previous = scene.table
  }
  expect(on(things, `stacks:${needs}`)).toEqual([4, 16, 7])
  expect(h.over?.gain).toEqual({ [h.over!.win]: 84 })
})

test('an ordinary supported final call still pays before the usual gather', () => {
  const { room, t, h, act, turn, needs, raiser, first, giver } =
    beforeThirdRaise()
  expect(E.raiseCanBeCalled(t, raiser, [0, 0, 8])).toBe(true)
  act({ k: 'raise', to: 8, c: [0, 0, 8] })
  for (const id of [first, giver, needs]) {
    expect(turn()).toBe(id)
    let pay = E.owes(t, id)!
    while (!pay.c) {
      expect(pay.change).not.toBeNull()
      expect(
        room.take(id, { t: 'swap', k: pay.change!.k, with: pay.change!.who })
      ).toBe(true)
      pay = E.owes(t, id)!
    }
    const before = structuredClone(room.said(needs)!)
    act({ k: 'call', c: pay.c })
    const after = structuredClone(room.said(needs)!)
    expect(after.hand?.closedCall).toBeUndefined()
    if (id === needs) {
      expect(h.over).not.toBeNull()
      expect(
        steps(before, after)
          .map(s => s.act)
          .slice(0, 2)
      ).toEqual(['bet', 'gather'])
    }
  }
})
