import { afterAll, beforeAll, expect, test } from 'vitest'
import * as E from '../src/engine.ts'
import { Hub } from '../src/hub.ts'
import { openRedis as openStore } from '../src/redis.ts'
import { Room } from '../src/room.ts'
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
