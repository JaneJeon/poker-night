// Both connection protocols at the same running server, sharing the same room and rules.
import { setTimeout as sleep } from 'node:timers/promises'
import { io, type Socket } from 'socket.io-client'
import { afterAll, afterEach, beforeAll, expect, test } from 'vitest'
import { enterRoom } from '../src/app/talk/room.ts'
import type { Said } from '../src/app/things/said.ts'
import { Room } from '../src/room.ts'
import type { ToBrowser, ToServer, RoomNow } from '../src/wire.ts'
import {
  chipsOnTable,
  closeEverything,
  newRoom,
  newToken,
  openRedis,
  Phone,
  roomId,
  startServer,
  until,
  type Redis,
  type Server
} from './table.ts'

let redis: Redis
let one: Server
let two: Server
const leave: (() => void)[] = []

beforeAll(async () => {
  redis = (await openRedis()).redis
  one = await startServer()
  two = await startServer()
})
afterEach(() => leave.splice(0).forEach(close => close()))
afterAll(closeEverything)

// The React client, with exactly the callbacks its screens and table receive.
function player(server: Server, key: string, me = newToken()) {
  let now: RoomNow | null = null
  let table: Said | null = null
  const events: string[] = []
  const glimpses: unknown[] = []
  const refusals: string[] = []
  const losses: boolean[] = []
  const room = enterRoom(
    { room: key, me },
    {
      now: value => {
        now = value
        events.push(value.is)
        if (value.is !== 'table') table = null
      },
      lost: lost => losses.push(lost),
      closed: reason => events.push(reason)
    },
    server.http
  )
  leave.push(() => room.leave())
  const talk = room.table({
    said: value => {
      table = value
      events.push('said')
    },
    refused: reason => refusals.push(reason),
    glimpse: (who, glimpse) => glimpses.push({ who, glimpse })
  })
  return {
    room,
    talk,
    me,
    events,
    glimpses,
    refusals,
    losses,
    get now() {
      return now
    },
    get table() {
      return table
    },
    get id() {
      return table?.me
    },
    get seat() {
      return table?.hand?.seats.find(seat => seat.id === table?.me)
    }
  }
}

test('room.link-leads-to-door, table.same-for-all, place.cards-stay-hidden, room.sealed-leads-to-one-next-room', async () => {
  const key = await newRoom(one)
  const a = player(one, key)
  const b = player(two, key)
  const guest = player(one, key)
  await until(() => [a, b, guest].every(p => p.now?.is === 'door'))
  expect(guest.events).toEqual(['door'])
  expect(await a.room.say({ t: 'sit', name: 'Robin' })).toBe(null)
  expect(a.events.slice(-2)).toEqual(['table', 'said'])
  expect(await b.room.say({ t: 'sit', name: 'Avery' })).toBe(null)
  await until(() => a.table?.players.length === 2 && a.table.deal)
  // The pre-React client can still enter the same server and seat using its own transport.
  const legacy = await new Phone(key, a.me).open(one)
  expect(legacy.me).toBe(a.id)
  expect(legacy.names()).toEqual(['Robin', 'Avery'])

  a.talk.say({ t: 'deal', v: a.table!.v })
  await until(() => [a, b].every(p => p.table?.hand?.street === 0))
  expect(a.seat?.down).toHaveLength(4)
  expect(a.table!.hand!.seats.find(s => s.id === b.id)?.down).toBe(null)
  expect(b.table!.hand!.seats.find(s => s.id === a.id)?.down).toBe(null)
  expect(guest.table).toBe(null)
  expect(guest.events).not.toContain('said')
  const moment = { no: a.table!.hand!.no, n: a.table!.hand!.n }
  a.talk.show({ ...moment, lifts: [0, 1] })
  await until(() => b.glimpses.length === 1)
  expect(b.glimpses[0]).toEqual({
    who: a.id,
    glimpse: { ...moment, lifts: [0, 1] }
  })
  expect(a.glimpses).toEqual([])
  expect(guest.glimpses).toEqual([])

  for (const p of [a, b]) {
    const table = p.table!
    const hand = table.hand!
    p.talk.say({
      t: 'pick',
      no: hand.no,
      n: hand.n,
      cards: p.seat!.down!.slice(0, 2) as number[]
    })
    await until(() => a.table!.v > table.v && b.table!.v > table.v)
  }
  const { v } = a.table!
  a.talk.say({ t: 'deal', v })
  await until(() => [a, b].every(p => p.table?.hand?.street === 1))
  const [actor, waiting] = a.table!.options ? [a, b] : [b, a]
  const { no, n } = waiting.table!.hand!
  const holding = { no, n, held: [0, 1, 0] as [number, number, number] }
  const seen = actor.glimpses.length
  waiting.talk.show(holding)
  await until(() => actor.glimpses.length === seen + 1)
  expect(actor.glimpses.at(-1)).toEqual({
    who: waiting.id,
    glimpse: { ...holding, generation: waiting.table!.stackGeneration }
  })
  waiting.talk.show({ ...holding, held: [0, 99, 0] })
  waiting.talk.show({ ...holding, n: n - 1 })
  await sleep(100)
  expect(actor.glimpses.length).toBe(seen + 1)
  let raised = false
  for (let i = 0; i < 20 && !a.table!.hand!.over; i++) {
    const { v, hand } = a.table!
    if (hand!.due) {
      const dealer = await until(() => [a, b].find(p => p.table?.deal))
      dealer.talk.say({ t: 'deal', v: dealer.table!.v })
    } else {
      const actor = await until(() => [a, b].find(p => p.table?.options))
      const options = actor.table!.options!
      const move = options.check
        ? hand!.street === 2 && !raised
          ? { k: 'raise' as const, to: options.max }
          : { k: 'check' as const }
        : { k: 'call' as const }
      if (move.k === 'raise') raised = true
      actor.talk.say({ t: 'act', no: hand!.no, n: hand!.n, move })
    }
    await until(() => [a, b].every(p => p.table!.v > v))
    expect(chipsOnTable(a.table)).toBe(600)
  }
  expect(raised).toBe(true)
  expect(a.table!.hand!.over).toBeTruthy()
  expect(!!a.table!.all).toBe(true)
  expect(a.refusals).toEqual([])
  expect(b.refusals).toEqual([])
  const legacyResult = await until(() => (legacy.table as Said).hand?.over)
  expect(legacyResult.win).toBe(a.table!.hand!.over!.win)
  const resetting = socketFor(one, key, a.me)
  const reset = { t: 'reset', i: 'seal-once' } as const
  expect(await resetting.timeout(5000).emitWithAck('say', reset)).toBe(null)
  expect(await resetting.timeout(5000).emitWithAck('say', reset)).toBe(null)
  await until(() => [a, b, guest].every(p => p.now?.is === 'sealed'))
  expect(a.now).toEqual(b.now)
  expect(a.now).toEqual(guest.now)
  const [next, again] = await Promise.all([
    a.room.playAgain(),
    b.room.playAgain()
  ])
  expect(next).toBe(again)
  expect(next).not.toBe(key)
  const back = player(two, next, a.me)
  await until(() => back.table)
  expect(back.table?.players.find(p => p.id === back.id)?.chips).toBe(300)
})

function socketFor(server: Server, key: string, me = newToken()) {
  const socket: Socket<ToBrowser<Said>, ToServer> = io(server.http, {
    auth: { room: key, me },
    transports: ['websocket'],
    reconnection: false
  })
  leave.push(() => socket.disconnect())
  return socket
}

test('lost.said-once, reload.stays, leave.others-see-away and place.newest-device-wins', async () => {
  const key = await newRoom(one)
  const token = newToken()
  const socket = socketFor(one, key, token)
  const events: string[] = []
  let current: Said | undefined
  socket.on('room', value => events.push(value.is))
  socket.on('said', value => {
    current = value
    events.push('said')
  })
  const first = { t: 'sit', name: 'Robin', i: 'one' } as const
  expect(await socket.timeout(5000).emitWithAck('say', first)).toBe(null)
  expect(events.slice(-2)).toEqual(['table', 'said'])
  const b = player(two, key)
  expect(await b.room.say({ t: 'sit', name: 'Avery' })).toBe(null)
  await until(() => current?.players.length === 2)
  const swap = { t: 'swap', k: 0, with: b.id!, i: 'swap-once' } as const
  expect(await socket.timeout(5000).emitWithAck('say', swap)).toBe(null)
  const own = () => current!.players.find(p => p.id === current!.me)!
  expect(own().has).toEqual([3, 13, 20])
  const before = events.length
  expect(await socket.timeout(5000).emitWithAck('say', swap)).toBe(null)
  expect(events.slice(before)).toEqual(['said'])
  expect(own().has).toEqual([3, 13, 20])
  const sinceRefusal = events.length
  expect(
    await socket
      .timeout(5000)
      .emitWithAck('say', { t: 'deal', v: -1, i: 'stale' })
  ).toBe('late')
  expect(events.slice(sinceRefusal)).toEqual(['said'])

  socket.disconnect()
  await until(
    () => b.table!.players.find(p => p.name === 'Robin')?.on === false
  )
  const rejoined = socketFor(two, key, token)
  let returned: Said | undefined
  rejoined.on('said', value => {
    returned = value
  })
  expect(await rejoined.timeout(5000).emitWithAck('say', swap)).toBe(null)
  expect(returned?.players.find(p => p.id === returned?.me)?.has).toEqual([
    3, 13, 20
  ])
  await until(() => b.table!.players.find(p => p.name === 'Robin')?.on)

  const replacement = socketFor(one, key)
  const claim = { t: 'claim', id: returned!.me!, i: 'claim-once' } as const
  let atDoor: RoomNow | undefined
  replacement.on('room', now => {
    atDoor = now
  })
  await until(() => atDoor?.is === 'door')
  expect(await replacement.timeout(5000).emitWithAck('say', claim)).toBe(
    'taken'
  )
  rejoined.disconnect()
  await until(
    () =>
      atDoor?.is === 'door' &&
      atDoor.people.some(p => p.name === 'Robin' && !p.here)
  )
  expect(await replacement.timeout(5000).emitWithAck('say', claim)).toBe(null)
  expect(atDoor).toMatchObject({ is: 'table' })
  const former = player(two, key, token)
  await until(() => former.now?.is === 'door')
  expect(former.now).toMatchObject({ is: 'door', was: claim.id })
  expect(await former.room.say({ t: 'claim', id: claim.id })).toBe(null)
  await until(() => atDoor?.is === 'door')
  // The claim was heard before its acknowledgement was lost. Repeating it cannot take the place again.
  expect(await replacement.timeout(5000).emitWithAck('say', claim)).toBe(null)
  expect(atDoor).toMatchObject({ is: 'door', was: claim.id })
  expect(former.id).toBe(claim.id)
})

test('a missing room is refused before the connection starts', async () => {
  const p = player(one, 'nonexistent')
  await until(() => p.events.includes('gone'))
  expect(p.table).toBe(null)
  expect(p.events).toEqual(['gone'])
  await sleep(100)
  expect(p.events).toEqual(['gone'])
})

// The store has the result of a real exchange but the notification has been lost.
test('a room catches up without the browser asking after missing Redis news', async () => {
  const key = await newRoom(one)
  const a = player(one, key)
  const b = player(two, key)
  expect(await a.room.say({ t: 'sit', name: 'Robin' })).toBe(null)
  expect(await b.room.say({ t: 'sit', name: 'Avery' })).toBe(null)
  await until(() => a.table?.players.length === 2)
  const held = () => b.table!.players.find(p => p.id === a.id)!.has
  const address = `poker:room:${roomId(key)}`
  const { v, text } = await redis.hGetAll(address)
  const room = new Room({ v: Number(v), text, heard: {} })
  expect(room.take(a.me, { t: 'swap', k: 0, with: b.id })).toBe(true)
  await redis.hSet(address, { text: room.text(), v: Number(v) + 1 })
  await until(() => held()[1] === 13, 'a missed version was never recovered')
  expect(held()).toEqual([3, 13, 20])
})

test('a connected React client returns to its place after a server replacement', async () => {
  const replaced = await startServer()
  const key = await newRoom(replaced)
  const a = player(replaced, key)
  const b = player(two, key)
  expect(await a.room.say({ t: 'sit', name: 'Robin' })).toBe(null)
  expect(await b.room.say({ t: 'sit', name: 'Avery' })).toBe(null)
  await until(() => a.table?.players.length === 2 && a.table.deal)
  a.talk.say({ t: 'deal', v: a.table!.v })
  await until(() => a.table?.hand && b.table?.hand)
  const cards = a.seat!.down
  const counts = a.events.length
  const id = a.id
  replaced.process.kill('SIGTERM')
  await until(() => replaced.process.exitCode !== null)
  expect(replaced.process.exitCode).toBe(0)
  await startServer({ PORT: String(replaced.port) })
  await until(() => a.events.slice(counts).includes('said'))
  expect(a.id).toBe(id)
  expect(a.seat!.down).toEqual(cards)
  expect(a.losses).not.toContain(true)
  expect(b.table?.players.find(p => p.id === id)?.on).toBe(true)
})
