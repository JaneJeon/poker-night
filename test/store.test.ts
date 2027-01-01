// Memory and Redis have to behave the same.
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'
import { Hub } from '../src/hub.ts'
import * as inRedis from '../src/redis.ts'
import { Room } from '../src/room.ts'
import { returnRequest } from './return-proof.ts'
import { RETURN_PROOF_FOR } from '../src/return-proof.ts'
import { Memory, ROOMS_PER_HOUR, type News, type Store } from '../src/store.ts'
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

    test('an absence proof never survives reconnect and exit in the same millisecond', async () => {
      id = newToken()
      const now = Date.now()
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
      try {
        await store.save(id, 0, 'room')
        await store.hear(id, 'ann 1')
        const old = (await store.hear(id, 'ann 1', true))!
        const witness = {
          tokens: ['ann'],
          seen: old.heard.ann,
          marker: old.presenceMarks!.ann,
          observedAt: now
        }
        await store.hear(id, 'ann 2')
        const away = (await store.hear(id, 'ann 2', true))!
        expect(away.heard.ann).toBe(witness.seen)
        expect(away.presenceMarks!.ann).not.toBe(witness.marker)
        expect(await store.save(id, 1, 'obsolete', witness)).toBe(false)
        expect(
          await store.save(id, 1, 'fresh', {
            ...witness,
            seen: away.heard.ann,
            marker: away.presenceMarks!.ann
          })
        ).toBe(true)
      } finally {
        clock.mockRestore()
      }
    })

    test('a return proof expires at its own deadline, before presence history', async () => {
      id = newToken()
      const now = Date.now()
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
      try {
        await store.save(id, 0, 'room')
        const away = (await store.hear(id, 'ann 1', true))!
        const witness = {
          tokens: ['ann'],
          seen: away.heard.ann,
          marker: away.presenceMarks!.ann,
          observedAt: now
        }
        clock.mockReturnValue(now + RETURN_PROOF_FOR - 1)
        expect(await store.save(id, 1, 'last moment', witness)).toBe(true)
        clock.mockReturnValue(now + RETURN_PROOF_FOR)
        expect(await store.save(id, 2, 'too late', witness)).toBe(false)
      } finally {
        clock.mockRestore()
      }
    })

    test('free.current-place: a reconnect between reading and saving cannot free a place', async () => {
      id = newToken()
      const room = new Room()
      for (const name of ['A', 'B', 'C', 'D'])
        room.take(name, { t: 'sit', name })
      await store.save(id, 0, room.text())
      for (const name of ['A', 'B', 'C', 'D'])
        await store.hear(id, `${name} line`)
      await store.hear(id, 'D line', true)
      const hub = new Hub(store)
      const before = (await hub.look(id))!
      const target = before.playerOf.D
      const request = {
        ...returnRequest(before, 'A', 'remove', target),
        i: 'free'
      }
      const save = store.save.bind(store)
      const interpose = vi
        .spyOn(store, 'save')
        .mockImplementation(async (key, version, body, away) => {
          if (away) await store.hear(id, 'D new-link')
          return save(key, version, body, away)
        })
      try {
        const messages: object[] = []
        const connection = {
          room: id,
          token: 'A',
          name: 'line',
          send: (raw: string) => messages.push(JSON.parse(raw) as object),
          close() {}
        }
        await hub.receive(connection, JSON.stringify(request))
        expect(messages).toContainEqual({ no: 'returnstale' })
        const after = (await hub.look(id))!
        expect(after.online(target)).toBe(true)
        expect(after.text()).toBe(before.text())
      } finally {
        interpose.mockRestore()
      }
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
