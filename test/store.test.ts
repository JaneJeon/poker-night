// Memory and Redis have to behave the same.
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import * as inRedis from '../src/redis.ts'
import { Memory, ROOMS_PER_HOUR, type News, type Store } from '../src/store.ts'
import { HEARD_FOR } from '../src/return-proof.ts'
import { closeEverything, newToken, openRedis, until } from './table.ts'

const kinds = {
  memory: () => new Memory(),
  redis: async () => inRedis.openRedis((await openRedis()).redisUrl)
}

afterAll(closeEverything)

for (const [kind, open] of Object.entries(kinds)) {
  describe(kind, () => {
    let store: Store
    let id: string

    beforeAll(async () => {
      store = await open()
    })

    test('replaces only the version it was asked to', async () => {
      id = newToken()
      expect(await store.load(id)).toBe(null)
      expect(await store.save(id, 0, 'first')).toBe(true)
      expect(await store.save(id, 0, 'late')).toBe(false)
      expect(await store.load(id)).toEqual({ v: 1, text: 'first', heard: {} })
      const racing = ['x', 'y', 'z'].map(text => store.save(id, 1, text))
      const saved = await Promise.all(racing)
      expect(saved.filter(Boolean).length).toBe(1)
    })

    test('knows which connections were heard, and when somebody’s last one ended', async () => {
      id = newToken()
      expect(await store.hear(id, 'ann 1')).toBe(null)
      await store.save(id, 0, 'room')
      await store.hear(id, 'ann 1')
      const both = await store.hear(id, 'ben 2')
      expect(Object.keys(both!.heard).sort()).toEqual(['ann 1', 'ben 2'])
      const ended = await store.hear(id, 'ann 1', true)
      expect(Object.keys(ended!.heard).sort()).toEqual(['ann', 'ben 2'])
    })

    test('does not save a seat return if the former occupant reconnects', async () => {
      id = newToken()
      await store.save(id, 0, 'room')
      await store.hear(id, 'ann 1')
      const ended = (await store.hear(id, 'ann 1', true))!
      const away = {
        tokens: ['ann'],
        seen: ended.heard.ann,
        observedAt: Date.now()
      }
      await store.hear(id, 'ann 2')
      expect(await store.save(id, ended.v, 'removed', away)).toBe(false)
      expect((await store.load(id))!.text).toBe('room')
      const fresh = (await store.hear(id, 'ann 2', true))!
      expect(
        await store.save(id, fresh.v, 'expired', {
          tokens: ['ann'],
          seen: fresh.heard.ann,
          observedAt: Date.now() - HEARD_FOR
        })
      ).toBe(false)
      expect(
        await store.save(id, fresh.v, 'from future', {
          tokens: ['ann'],
          seen: fresh.heard.ann,
          observedAt: Date.now() + 1000
        })
      ).toBe(false)
      expect(
        await store.save(id, fresh.v, 'removed', {
          tokens: ['ann'],
          seen: fresh.heard.ann,
          observedAt: Date.now()
        })
      ).toBe(true)
    })

    test('tells everyone what changed and what was said', async () => {
      id = newToken()
      const news: News[] = []
      store.listen((room, item) => {
        if (room === id) news.push(item)
      })
      await store.save(id, 0, 'room')
      store.shout(id, { say: { x: 1 }, from: 'ann' })
      await until(() => news.length === 2)
      expect(news).toEqual([{ v: 1 }, { say: { x: 1 }, from: 'ann' }])
    })

    test('counts the new rooms of one address', async () => {
      const make = () => store.make(newToken(), 'room', kind)
      for (let i = 0; i < ROOMS_PER_HOUR; i++) expect(await make()).toBe('')
      expect(await make()).toBe('many')
    })
  })
}
