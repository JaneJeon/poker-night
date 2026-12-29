import { afterAll, beforeAll, expect, test } from 'vitest'
import { Hub, type Connection } from '../src/hub.ts'
import { openRedis as openStore } from '../src/redis.ts'
import { Room } from '../src/room.ts'
import { roomWith } from './exchange-fixture.ts'
import { returnRequest } from './return-proof.ts'
import { closeEverything, openRedis, type Redis } from './table.ts'

function quote(from: string, who: string, seq: number, i: string) {
  return {
    t: 'exchange',
    from,
    with: who,
    seq,
    i,
    c: [0, 1, 0],
    back: [0, 0, 10],
    no: null
  }
}

const fresh = () => roomWith([4, 8, 20], [4, 8, 20], [4, 8, 20])

const restored = (room: Room) =>
  new Room({ v: 1, text: room.text(), heard: {} })

test('lost.said-once, place.one-person-one-place: another tab cannot repeat an older quote', () => {
  const room = fresh()
  const a = quote('0', '1', 0, 'quote-a')
  const b = { ...quote('0', '1', 1, 'quote-b'), c: a.back, back: a.c }
  expect(room.take('0', a)).toBe(true)
  const first = room.text()
  expect(() => room.take('0', { ...a, seq: 1 })).toThrow('late')
  expect(room.text()).toBe(first)
  expect(room.take('0', b)).toBe(true)
  const saved = restored(room)
  const before = saved.text()
  expect(() => saved.take('0', a)).toThrow('late')
  expect(saved.take('0', b)).toBe(false)
  expect(saved.text()).toBe(before)
  expect(saved.t.players.map(p => p.has)).toEqual(
    fresh().t.players.map(p => p.has)
  )
  expect(saved.said('0')?.exchangeSeq).toBe(2)
  expect(saved.said('1')?.exchangeSeq).toBe(0)
  expect(saved.said('1')).not.toHaveProperty('exchanges')
  expect(saved.said('1')?.players[0]).not.toHaveProperty('exchangeSeq')
})

test('lost.said-once: the new quote and preceding old swap keep independent receipts', () => {
  const room = fresh()
  const z = { t: 'swap', k: 1, with: '2', i: 'old-z' }
  const a = quote('0', '1', 1, 'quote-a')
  expect(room.take('0', z)).toBe(true)
  expect(room.take('0', a)).toBe(true)
  const saved = restored(room)
  const before = saved.text()
  expect(saved.take('0', z)).toBe(false)
  expect(saved.take('0', a)).toBe(false)
  expect(saved.text()).toBe(before)
  expect(saved.said('0')?.got).toBe(z.i)
  expect(saved.t.exchanges?.['0']).toEqual({ seq: 2, id: a.i })
  // A genuinely new, identical offer is allowed after the earlier one was accepted.
  expect(saved.take('0', quote('0', '1', 2, 'quote-b'))).toBe(true)
  expect(saved.t.exchanges?.['0']).toEqual({ seq: 3, id: 'quote-b' })
})

test('a same-player primitive swap ages a held quote but its retry does not', () => {
  const room = fresh()
  const held = quote('0', '1', 0, 'held-a')
  const z = { t: 'swap', k: 0, with: '2', i: 'old-z' }
  expect(room.take('0', z)).toBe(true)
  const saved = restored(room)
  const afterZ = saved.text()
  expect(saved.view('0')).toMatchObject({ exchangeSeq: 1, got: z.i })
  expect(saved.view('1')).toMatchObject({ exchangeSeq: 0 })
  expect(saved.t.players.map(p => p.has)).toEqual([
    [3, 13, 20],
    [4, 8, 20],
    [5, 3, 20]
  ])
  expect(() => saved.take('0', held)).toThrow('late')
  expect(() => saved.take('0', { ...held, i: z.i })).toThrow('late')
  expect(saved.take('0', z)).toBe(false)
  expect(saved.text()).toBe(afterZ)
  const next = quote('0', '1', 1, 'fresh-a')
  expect(saved.take('0', next)).toBe(true)
  const afterA = saved.text()
  expect(saved.take('0', z)).toBe(false)
  expect(saved.take('0', next)).toBe(false)
  expect(saved.text()).toBe(afterA)
})

test('a refused swap or an exchange chosen by another player leaves a compatible offer current', () => {
  const room = fresh()
  const held = quote('0', '1', 0, 'held-a')
  const before = room.text()
  expect(() => room.take('0', { t: 'swap', k: 99, i: 'bad' })).toThrow('bad')
  expect(() =>
    room.take('0', { t: 'swap', k: 0, with: '0', i: 'self' })
  ).toThrow('none')
  expect(room.text()).toBe(before)
  expect(room.take('0', { t: 'leave', i: 'ordinary' })).toBe(true)
  expect(room.view('0')).toMatchObject({ exchangeSeq: 0 })
  expect(room.take('2', { t: 'swap', k: 0, with: '0', i: 'other' })).toBe(true)
  expect(room.view('0')).toMatchObject({ exchangeSeq: 0 })
  expect(room.view('2')).toMatchObject({ exchangeSeq: 1 })
  expect(room.take('0', held)).toBe(true)
})

test('a later primitive swap supersedes the latest quote receipt without accepting its replay', () => {
  const room = fresh()
  const a = quote('0', '1', 0, 'quote-a')
  const z = { t: 'swap', k: 0, with: '2', i: 'old-z' }
  expect(room.take('0', a)).toBe(true)
  expect(room.take('0', z)).toBe(true)
  const saved = restored(room)
  const text = saved.text()
  expect(saved.view('0')).toMatchObject({ exchangeSeq: 2, got: z.i })
  expect(saved.t.exchanges?.['0']).toEqual({ seq: 2, id: '' })
  expect(() => saved.take('0', a)).toThrow('late')
  expect(() => saved.take('0', { ...a, seq: 1 })).toThrow('late')
  expect(saved.take('0', z)).toBe(false)
  expect(saved.text()).toBe(text)
  expect(saved.take('0', quote('0', '1', 2, 'new-identical'))).toBe(true)
})

test('a new browser claiming the same player sees the same accepted exchange count', () => {
  const room = fresh()
  const z = { t: 'swap', k: 0, with: '2', i: 'old-z' }
  expect(room.take('0', z)).toBe(true)
  const saved = restored(room)
  expect(saved.take('new-browser', { t: 'claim', id: '0', i: 'claim' })).toBe(
    true
  )
  expect(saved.view('new-browser')).toMatchObject({ me: '0', exchangeSeq: 1 })
  const afterClaim = saved.text()
  expect(() => saved.take('new-browser', quote('0', '1', 0, 'held'))).toThrow(
    'late'
  )
  expect(saved.text()).toBe(afterClaim)
  expect(saved.take('new-browser', quote('0', '1', 1, 'fresh'))).toBe(true)
})

test('a replacement occupant cannot pay for a discarded player’s quoted exchange', () => {
  const room = fresh()
  const a = quote('0', '1', 0, 'quote-a')
  expect(room.take('0', a)).toBe(true)
  room.take('0', { ...returnRequest(room, '0', 'notme', '0'), i: 'give-back' })
  room.take('0', { t: 'sit', name: 'Replacement', i: 'new-seat' })
  const newOwner = room.playerOf['0']
  expect(newOwner).not.toBe('0')
  expect(room.t.exchanges).not.toHaveProperty('0')
  expect(room.said('0')?.exchangeSeq).toBe(0)
  const before = room.text()
  expect(() => room.take('0', a)).toThrow('late')
  expect(room.text()).toBe(before)
  expect(room.take('0', quote(newOwner, '1', 0, 'new-owner-quote'))).toBe(true)
})

let redis: Redis
let redisUrl: string
beforeAll(async () => {
  const opened = await openRedis()
  redis = opened.redis
  redisUrl = opened.redisUrl
})
afterAll(() => {
  redis?.destroy()
  closeEverything()
})

test('a raw sender hears the accepted quote once while other tabs keep their legacy acknowledgement', async () => {
  const store = await openStore(redisUrl)
  const room = fresh()
  const id = 'quoted-raw-ack'
  expect(await store.save(id, 0, room.text())).toBe(true)
  const hub = new Hub(store)
  const connect = async (name: string, token: string) => {
    const received: ReturnType<Room['view']>[] = []
    const connection: Connection = {
      room: id,
      token,
      name,
      send: text => received.push(JSON.parse(text) as ReturnType<Room['view']>),
      close: () => {}
    }
    await hub.enter(connection)
    return { connection, received }
  }
  const z = { t: 'swap', k: 1, with: '2', i: 'old-z' }
  const a = quote('0', '1', 1, 'quote-a')
  const primary = await connect('sender', '0')
  const duplicate = await connect('other-tab', '0')
  const observer = await connect('observer', '1')
  try {
    await hub.receive(duplicate.connection, JSON.stringify(z))
    const afterZ = (await store.load(id))!
    await hub.receive(primary.connection, JSON.stringify(a))
    const afterA = (await store.load(id))!
    const accepted = new Room(afterA)
    const news = accepted.t.news?.n
    const atNews = (received: ReturnType<Room['view']>[]) =>
      received.filter(view => 'news' in view && view.news?.n === news)
    expect(afterA.v).toBe(afterZ.v + 1)
    expect(accepted.said('0')?.got).toBe(z.i)
    expect(atNews(primary.received)).toHaveLength(1)
    expect(atNews(primary.received)[0]).toMatchObject({
      got: a.i,
      exchangeSeq: 2
    })
    expect(atNews(duplicate.received)).toHaveLength(1)
    expect(atNews(duplicate.received)[0]).toMatchObject({
      got: z.i,
      exchangeSeq: 2
    })
    expect(atNews(observer.received)).toHaveLength(1)
    expect(atNews(observer.received)[0]).toMatchObject({
      got: null,
      exchangeSeq: 0
    })
    // Both old and new repeats are answered directly but neither writes another room or news version.
    await hub.receive(duplicate.connection, JSON.stringify(z))
    await hub.receive(primary.connection, JSON.stringify(a))
    expect(await store.load(id)).toEqual(afterA)
    expect(atNews(primary.received)).toHaveLength(2)
    expect(atNews(primary.received).at(-1)).toMatchObject({ got: a.i })
    expect(atNews(duplicate.received)).toHaveLength(2)
    expect(atNews(duplicate.received).at(-1)).toMatchObject({ got: z.i })
    expect(atNews(observer.received)).toHaveLength(1)
  } finally {
    await hub.exit(primary.connection)
    await hub.exit(duplicate.connection)
    await hub.exit(observer.connection)
    store.close()
  }
})
