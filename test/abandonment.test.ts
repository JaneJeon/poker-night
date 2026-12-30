import { expect, test } from 'vitest'
import { Room } from '../src/room.ts'

const HOUR = 3600_000
const START = Date.UTC(2026, 0, 1)

function playedRoom() {
  const room = new Room(undefined, START)
  room.heard = { 'ann 1': START, 'ben 1': START }
  room.take('ann', { t: 'sit', name: 'Ann' })
  room.take('ben', { t: 'sit', name: 'Ben' })
  room.take('ann', { t: 'deal', v: room.t.v })
  return room
}

test('seal.after-one-hour-empty', () => {
  const room = playedRoom()
  room.now = START + HOUR - 1
  expect(room.isAbandoned()).toBe(false)
  room.now += 1
  expect(room.isAbandoned()).toBe(true)
})

test('a seated player’s latest presence delays sealing', () => {
  const room = playedRoom()
  room.heard['ben 1'] = START + HOUR
  room.now = START + HOUR + 1
  expect(room.isAbandoned()).toBe(false)
  room.now = START + 2 * HOUR
  expect(room.isAbandoned()).toBe(true)
})
