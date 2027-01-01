import { expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Room } from '../src/room.ts'
import { canCancelSit } from '../src/return-proof.ts'
import { returnRequest } from './return-proof.ts'

const sit = (room: Room, name: string) => room.take(name, { t: 'sit', name })
const notMe = (room: Room, token: string) =>
  room.take(token, returnRequest(room, token, 'notme', room.playerOf[token]))
const reload = (room: Room, text = room.text()) =>
  new Room({ v: room.v, text, heard: room.heard }, room.now)

test('place.not-me-keeps-the-person: undoing a new name only returns its original chips', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  sit(room, 'C')
  sit(room, 'D')
  const absent = room.playerOf.D
  room.take('A', returnRequest(room, 'A', 'remove', absent))
  // D's saved claim survives a different, fresh name being entered and undone.
  const earlier = structuredClone(room.t.putAway)
  const others = structuredClone(room.t.players)
  const previous = E.total(room.t)
  sit(room, 'Mistake')
  const claimedBefore = E.seatMix(room.t, 'D')
  expect(claimedBefore).not.toBeNull()
  const mistake = room.playerOf.Mistake
  expect(canCancelSit(room, mistake)).toBe(true)
  const restored = reload(room)
  expect(notMe(restored, 'Mistake')).toBe(true)
  expect(restored.t.players).toEqual(others)
  expect(restored.t.putAway).toEqual(earlier)
  expect(E.total(restored.t)).toEqual(previous)
  expect(E.seatMix(restored.t, 'D')).not.toBeNull()
  expect(E.paper(restored.t)).toHaveLength(4)
})

test('cancelling an unused name after another player sits does not change a live wager', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  room.heard = { 'A line': room.now, 'B line': room.now }
  room.take('A', { t: 'deal', v: room.t.v })
  for (const token of ['A', 'B']) {
    const seat = room.t.hand!.seats.find(s => s.id === room.playerOf[token])!
    room.take(token, {
      t: 'pick',
      cards: seat.down.slice(0, 2),
      no: room.t.hand!.no
    })
  }
  room.take('A', { t: 'deal', v: room.t.v })
  sit(room, 'Mistake')
  sit(room, 'C')
  const actor = room.t.hand!.seats[room.t.hand!.turn].id
  const token = Object.keys(room.playerOf).find(
    t => room.playerOf[t] === actor
  )!
  const price = E.options(room.t, actor)
  const hand = structuredClone(room.t.hand)
  const otherChips = room.t.players.filter(p => p.id !== room.playerOf.Mistake)
  expect(notMe(room, 'Mistake')).toBe(true)
  expect(room.t.players).toEqual(otherChips)
  expect(room.t.hand).toEqual(hand)
  expect(E.options(room.t, actor)).toEqual(price)
  expect(price?.min).toBe(1)
  expect(
    room.take(token, {
      t: 'act',
      move: { k: 'raise', to: 1 },
      no: hand!.no,
      n: hand!.n
    })
  ).toBe(true)
})

test('place.not-me-keeps-the-person: undoing a new name leaves paid chips in their places', () => {
  const room = new Room()
  for (const token of ['A', 'B', 'C']) sit(room, token)
  room.heard = { 'A line': room.now, 'B line': room.now, 'C line': room.now }
  const t = room.t
  const deal = () => room.take('A', { t: 'deal', v: t.v })
  deal()
  const h = t.hand!
  for (const token of ['A', 'B', 'C'])
    room.take(token, {
      t: 'pick',
      cards: h.seats.find(s => s.id === room.playerOf[token])!.down.slice(0, 2),
      no: h.no
    })
  deal()
  const play = (move: E.Move) => {
    const token = Object.keys(room.playerOf).find(
      token => room.playerOf[token] === h.seats[h.turn].id
    )!
    return room.take(token, { t: 'act', move, no: h.no, n: h.n })
  }
  while (!h.due) play({ k: 'check' })
  deal()
  play({ k: 'raise', to: 10, c: [0, 1, 0] })
  play({ k: 'call', c: [0, 1, 0] })
  expect(h.pot).toEqual([0, 2, 3])
  expect(h.seats.filter(s => s.bet).map(s => s.put)).toEqual([
    [0, 1, 0],
    [0, 1, 0]
  ])
  const before = structuredClone(t)
  const paper = E.paper(t)
  sit(room, 'Mistake')
  expect(canCancelSit(room, room.playerOf.Mistake)).toBe(true)
  expect(notMe(room, 'Mistake')).toBe(true)
  expect(t.hand).toEqual(before.hand)
  expect(t.players).toEqual(before.players)
  expect(t.putAway).toEqual(before.putAway)
  expect(E.paper(t)).toEqual(paper)
  expect(E.total(t)).toEqual(E.total(before))
  expect(play({ k: 'call', c: [0, 1, 0] })).toBe(true)
  expect(h.due).toBe(true)
  expect(h.pot).toEqual([0, 3, 3])
})

test('Not me after a claim releases the device and preserves even an unused place', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  const id = room.playerOf.A
  const table = structuredClone(room.t)
  room.take('other-device', { t: 'claim', id })
  expect(canCancelSit(room, id)).toBe(false)
  expect(notMe(room, 'other-device')).toBe(true)
  expect(room.t).toEqual(table)
  expect(room.playerOf['other-device']).toBeUndefined()
  expect(room.formerPlayerOf.A).toBe(id)
  room.take('A', { t: 'claim', id })
  expect(room.playerOf.A).toBe(id)
})

test('Not me keeps a used place at 300, even when the current hand was dealt without it', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  sit(room, 'C')
  room.heard = { 'A line': room.now, 'B line': room.now }
  for (const loser of ['A', 'B']) {
    const dealer = Object.keys(room.playerOf).find(
      token => room.playerOf[token] === room.keeper()
    )!
    room.take(dealer, { t: 'deal', v: room.t.v })
    room.take(loser, { t: 'leave' })
    expect(room.t.hand?.over).toBeTruthy()
  }
  const id = room.playerOf.A
  expect(E.player(room.t, id).chips).toBe(300)
  room.heard = { 'B line': room.now, 'C line': room.now }
  room.take('B', { t: 'deal', v: room.t.v })
  expect(room.t.hand?.seats.some(seat => seat.id === id)).toBe(false)
  const table = structuredClone(room.t)
  const restored = reload(room)
  expect(notMe(restored, 'A')).toBe(true)
  expect(restored.t).toEqual(table)
  expect(E.paper(restored.t)).toHaveLength(3)
})

test('a returned line at 300 remains when the new device says Not me', () => {
  const room = new Room()
  for (const token of ['A', 'B', 'C', 'D']) sit(room, token)
  room.take('B', returnRequest(room, 'B', 'remove', room.playerOf.A))
  room.take('new-device', { t: 'sit', name: 'A' })
  const table = structuredClone(room.t)
  expect(E.paper(room.t)).toHaveLength(4)
  expect(notMe(room, 'new-device')).toBe(true)
  expect(room.t).toEqual(table)
  expect(E.paper(room.t)).toHaveLength(4)
})

test('a chip exchange means the new name can no longer be undone', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  room.take('A', { t: 'swap', with: room.playerOf.B, k: 0 })
  // The exchange involved both people. Neither was a mistake that can now be erased.
  expect(canCancelSit(room, room.playerOf.A)).toBe(false)
  expect(canCancelSit(room, room.playerOf.B)).toBe(false)
  const table = structuredClone(room.t)
  expect(notMe(room, 'B')).toBe(true)
  expect(room.t).toEqual(table)
})

test('an older writer discards the new-name evidence, so its next reader keeps the line', () => {
  const room = new Room()
  sit(room, 'A')
  sit(room, 'B')
  // This is the shape older Room.text() writes (also used by existing stored rooms).
  const oldText = JSON.stringify({
    t: room.t,
    owners: room.playerOf,
    before: room.formerPlayerOf,
    got: room.lastRequestOf,
    dealtTo: room.dealtTo,
    sealed: room.sealed
  })
  const restored = reload(room, oldText)
  const table = structuredClone(restored.t)
  expect(notMe(restored, 'A')).toBe(true)
  expect(restored.t).toEqual(table)
  expect(restored.playerOf.A).toBeUndefined()
})
