// Rooms in Redis. Every step is one small script, so it happens whole or not at all, whichever server it comes from.
import { createClient } from '@redis/client'
import type { Heard } from './room.ts'
import { PER_HOUR, ROOMS, type News, type Store } from './store.ts'

const UNUSED = 60 * 86400 // a room nobody has opened for sixty days is gone, in seconds
const at = (id: string) => `poker:room:${id}`
const there = (id: string) => `poker:here:${id}`
const ALL = 'poker:rooms'
const NEWS = 'poker:news'
const HANDS = 'poker:hands'
// Every use starts the sixty days anew. ARGV[1] is how long a room lives, 0 for one that never goes.
const LIVE = `local function live() if tonumber(ARGV[1]) > 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) redis.call('ZADD', '${ALL}', ARGV[2], ARGV[3]) end end `
const SAVE =
  LIVE +
  `if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[4] then return 0 end
  local v = tonumber(ARGV[4]) + 1
  redis.call('HSET', KEYS[1], 'v', v, 'text', ARGV[5]) live()
  if ARGV[6] ~= '' then redis.call('RPUSH', '${HANDS}', ARGV[6]) redis.call('LTRIM', '${HANDS}', -5000, -1) end
  redis.call('PUBLISH', '${NEWS}', ARGV[3] .. ' {"v":' .. v .. '}') return 1`
const HEAR =
  LIVE +
  `local v = redis.call('HGET', KEYS[1], 'v') if not v then return false end
  if ARGV[5] == '1' then redis.call('ZREM', KEYS[2], ARGV[4]) redis.call('ZADD', KEYS[2], ARGV[2], string.match(ARGV[4], '^%S+')) else redis.call('ZADD', KEYS[2], ARGV[2], ARGV[4]) end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[2] - 86400000) redis.call('EXPIRE', KEYS[2], 86400) live()
  return {v, redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')}`
const MAKE =
  LIVE +
  `redis.call('ZREMRANGEBYSCORE', '${ALL}', '-inf', ARGV[2] - ARGV[1] * 1000)
  if redis.call('ZCARD', '${ALL}') >= ${ROOMS} then return 'full' end
  local n = redis.call('INCR', KEYS[2]) if n == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
  if n > ${PER_HOUR} then return 'many' end
  redis.call('HSET', KEYS[1], 'v', 1, 'text', ARGV[4]) live() return ''`
// Name and time, name and time.
const pairs = (row: string[]): Heard =>
  Object.fromEntries(
    row.flatMap((name, i) => (i % 2 ? [] : [[name, Number(row[i + 1])]]))
  )

// `forever`: rooms that never go away. A command that can't reach Redis fails at once instead of waiting, so whoever asked can try again
// somewhere that works.
export async function openRedis(
  url: string,
  forever: string[] = []
): Promise<Store & { close(): void }> {
  const db = createClient({
    url,
    disableOfflineQueue: true,
    socket: { reconnectStrategy: tries => Math.min(50 * 2 ** tries, 1000) }
  })
  const ears: ((id: string, m: News) => void)[] = []
  db.on('error', (e: Error) => console.error('redis', e.message)) // it tries again by itself
  await db.connect()
  const life = (id: string) => (forever.includes(id) ? '0' : String(UNUSED))
  const run = (script: string, keys: string[], args: (string | number)[]) =>
    db.eval(script, { keys, arguments: args.map(String) })
  // Listening needs a connection of its own. What's missed while it's gone, every phone finds out with its next hello (hub.ts).
  const ear = db.duplicate()
  ear.on('error', (e: Error) => console.error('redis, ear', e.message))
  await ear.connect()
  await ear.subscribe(NEWS, s => {
    const i = s.indexOf(' ')
    const news = JSON.parse(s.slice(i + 1)) as News
    for (const f of ears) f(s.slice(0, i), news)
  })
  return {
    async load(id) {
      const [[v, text], heard] = await Promise.all([
        db.hmGet(at(id), ['v', 'text']),
        db.zRangeWithScores(there(id), 0, -1)
      ])
      if (v === null || text === null) return null
      return {
        v: Number(v),
        text,
        heard: Object.fromEntries(heard.map(h => [h.value, h.score]))
      }
    },
    async save(id, was, text, note) {
      const args = [life(id), Date.now(), id, was, text, note ?? '']
      return (await run(SAVE, [at(id)], args)) === 1
    },
    async hear(id, line, gone = false) {
      const args = [life(id), Date.now(), id, line, gone ? 1 : 0]
      const got = await run(HEAR, [at(id), there(id)], args)
      if (!got) return null
      const [v, heard] = got as unknown as [string, string[]]
      return { v: Number(v), heard: pairs(heard) }
    },
    shout(id, m) {
      db.publish(NEWS, `${id} ${JSON.stringify(m)}`).catch(() => {})
    },
    listen(f) {
      ears.push(f)
    },
    async make(id, text, from) {
      const args = [UNUSED, Date.now(), id, text]
      const keys = [at(id), `poker:from:${from}`]
      return (await run(MAKE, keys, args)) as '' | 'full' | 'many'
    },
    close() {
      ear.destroy()
      db.destroy()
    }
  }
}
