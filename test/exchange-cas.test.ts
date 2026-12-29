import { afterAll, beforeAll, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Hub } from '../src/hub.ts'
import { openRedis as openStore } from '../src/redis.ts'
import { Room } from '../src/room.ts'
import { paidHeapRoom } from './heap-exchange-fixture.ts'
import { closeEverything, openRedis, type Redis } from './table.ts'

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

test.each([1, 2])(
  'exchange: retries the same quote after losing Redis CAS to %i red exchanges',
  async count => {
    const store = await openStore(redisUrl)
    try {
      const id = 'exchange-cas-' + count
      const room = new Room()
      const mixes: E.Chips[] = [
        [1, 8, 0],
        [0, 5, 20],
        [0, 0, 20]
      ]
      for (const [n, has] of mixes.entries()) {
        const seat = String(n)
        E.sit(room.t, seat, seat)
        room.playerOf[seat] = seat
        Object.assign(E.player(room.t, seat), { has, chips: E.worth(has) })
      }
      expect(await store.save(id, 0, room.text())).toBe(true)
      let conflict = true
      let attempts = 0
      let intervening = ''
      const hub = new Hub({
        ...store,
        async save(key, version, text) {
          attempts++
          if (conflict) {
            conflict = false
            const other = new Room((await store.load(key))!)
            for (let i = 0; i < count; i++)
              other.take('2', { t: 'swap', with: '1', k: 2, i: 'third-' + i })
            intervening = other.text()
            expect(await store.save(key, version, intervening)).toBe(true)
          }
          return store.save(key, version, text)
        }
      })
      const quote = {
        t: 'exchange',
        from: '0',
        seq: 0,
        with: '1',
        c: [1, 0, 0],
        back: [0, 4, 10],
        no: null,
        i: 'quoted'
      }
      const exchange = () => hub.change(id, current => current.take('0', quote))
      if (count === 1) {
        const accepted = (await exchange())!
        expect(attempts).toBe(2)
        expect(accepted.v).toBe(3)
        expect(accepted.t.players.map(p => p.has)).toEqual([
          [0, 12, 10],
          [1, 0, 20],
          [0, 1, 10]
        ])
        expect(accepted.t.news).toMatchObject({
          n: 5,
          c: quote.c,
          back: quote.back
        })
        expect(E.total(accepted.t)).toEqual(E.total(room.t))
        const saved = await store.load(id)
        await exchange()
        expect(attempts).toBe(2)
        expect(await store.load(id)).toEqual(saved)
      } else {
        await expect(exchange()).rejects.toThrow('none')
        expect(attempts).toBe(1)
        expect(await store.load(id)).toMatchObject({
          v: 2,
          text: intervening
        })
      }
    } finally {
      store.close()
    }
  }
)

test.each([true, false])(
  'exchange: only one quote with the same player sequence survives a Redis save conflict (%s is same request)',
  async sameRequest => {
    const store = await openStore(redisUrl)
    try {
      const id = `exchange-same-sequence-${sameRequest}`
      const room = new Room()
      for (const seat of ['0', '1']) {
        E.sit(room.t, seat, seat)
        room.playerOf[seat] = seat
      }
      expect(await store.save(id, 0, room.text())).toBe(true)
      const quote = {
        t: 'exchange',
        from: '0',
        seq: 0,
        with: '1',
        c: [0, 1, 0],
        back: [0, 0, 10],
        no: null,
        i: 'quote-a'
      }
      const competing = { ...quote, i: sameRequest ? quote.i : 'quote-b' }
      let attempts = 0
      const hub = new Hub({
        ...store,
        async save(key, version, text) {
          attempts++
          if (attempts === 1) {
            const other = new Room((await store.load(key))!)
            expect(other.take('0', competing)).toBe(true)
            expect(await store.save(key, version, other.text())).toBe(true)
          }
          return store.save(key, version, text)
        }
      })
      const exchange = hub.change(id, current => current.take('0', quote))
      if (sameRequest) expect((await exchange)?.v).toBe(2)
      else await expect(exchange).rejects.toThrow('late')
      expect(attempts).toBe(1)
      const saved = (await store.load(id))!
      expect(saved.v).toBe(2)
      const accepted = new Room(saved)
      expect(accepted.t.players.map(p => p.has)).toEqual([
        [4, 7, 30],
        [4, 9, 10]
      ])
      expect(accepted.t.exchanges?.['0']).toEqual({
        seq: 1,
        id: competing.i
      })
      expect(accepted.take('0', competing)).toBe(false)
      expect(accepted.text()).toBe(saved.text)
    } finally {
      store.close()
    }
  }
)

test.each([1, 2])(
  'exchange: the paid allocation is reserved only by the accepted loose quote after %i competing swaps',
  async count => {
    const store = await openStore(redisUrl)
    try {
      const key = `paid-heap-cas-${count}`
      const { room, id, token } = paidHeapRoom(5529)
      const h = room.t.hand!
      const before = E.splitBets(h)
      const seq = room.t.exchanges?.[id]?.seq ?? 0
      expect(room.view(token)).toMatchObject({ exchangeSeq: seq })
      expect(seq).toBe(1)
      expect(await store.save(key, 0, room.text())).toBe(true)
      let attempts = 0
      let intervening = ''
      const hub = new Hub({
        ...store,
        async save(k, version, text) {
          attempts++
          if (attempts === 1) {
            const other = new Room((await store.load(k))!)
            for (let i = 0; i < count; i++)
              other.take('a', { t: 'swap', with: 'b', k: 1, i: 'other-' + i })
            intervening = other.text()
            expect(await store.save(k, version, intervening)).toBe(true)
          }
          return store.save(k, version, text)
        }
      })
      const quote = {
        t: 'exchange',
        from: id,
        seq,
        with: 'pot',
        c: [0, 0, 10],
        back: [0, 1, 0],
        no: h.no,
        i: 'heap'
      }
      const exchange = () =>
        hub.change(key, current => current.take(token, quote))
      if (count === 1) {
        const accepted = (await exchange())!
        expect(accepted.v).toBe(3)
        expect(E.splitBets(accepted.t.hand!)).toEqual({
          left: [0, 0, 12],
          side: before.side,
          complete: true
        })
        expect(accepted.t.exchanges?.[id]).toEqual({ seq: seq + 1, id: 'heap' })
        expect(accepted.t.news).toMatchObject({
          n: room.t.news!.n + 2,
          c: quote.c,
          back: quote.back
        })
        const saved = await store.load(key)
        await exchange()
        expect(attempts).toBe(2)
        expect(await store.load(key)).toEqual(saved)
      } else {
        await expect(exchange()).rejects.toThrow('none')
        expect(attempts).toBe(1)
        expect(await store.load(key)).toMatchObject({ v: 2, text: intervening })
      }
    } finally {
      store.close()
    }
  }
)

test('exchange: a same-player primitive swap that wins the Redis save ages the pending quote', async () => {
  const store = await openStore(redisUrl)
  try {
    const key = 'legacy-wins-cas'
    const initial = new Room()
    for (const id of ['0', '1', '2']) {
      E.sit(initial.t, id, id)
      initial.playerOf[id] = id
    }
    expect(await store.save(key, 0, initial.text())).toBe(true)
    const z = { t: 'swap', k: 0, with: '2', i: 'old-z' }
    const a = {
      t: 'exchange',
      from: '0',
      seq: 0,
      with: '1',
      c: [0, 1, 0],
      back: [0, 0, 10],
      no: null,
      i: 'held-a'
    }
    let attempts = 0
    let intervening = ''
    const hub = new Hub({
      ...store,
      async save(id, version, text) {
        attempts++
        if (attempts === 1) {
          const other = new Room((await store.load(id))!)
          expect(other.take('0', z)).toBe(true)
          intervening = other.text()
          expect(await store.save(id, version, intervening)).toBe(true)
        }
        return store.save(id, version, text)
      }
    })
    await expect(hub.change(key, room => room.take('0', a))).rejects.toThrow(
      'late'
    )
    expect(attempts).toBe(1)
    const after = (await store.load(key))!
    expect(after).toMatchObject({ v: 2, text: intervening })
    const room = new Room(after)
    expect(room.view('0')).toMatchObject({ exchangeSeq: 1, got: z.i })
    expect(room.t.players.map(p => p.has)).toEqual([
      [3, 13, 20],
      [4, 8, 20],
      [5, 3, 20]
    ])
    await hub.change(key, room => room.take('0', z))
    expect(await store.load(key)).toEqual(after)
  } finally {
    store.close()
  }
})
