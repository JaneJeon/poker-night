// Rooms in Redis. Every step is one small script, so it happens whole or not at all, whichever server it comes from.
import { RedisClient } from 'bun'
import { PER_HOUR, ROOMS, type News, type Store } from './store'

const UNUSED = 60 * 86400 // a room nobody has opened for sixty days is gone, in seconds
const at = (id: string) => `poker:room:${id}`, there = (id: string) => `poker:here:${id}`, ALL = 'poker:rooms', NEWS = 'poker:news', HANDS = 'poker:hands'
// Every use starts the sixty days anew. ARGV[1] is how long a room lives, 0 for one that never goes.
const LIVE = `local function live() if tonumber(ARGV[1]) > 0 then redis.call('EXPIRE', KEYS[1], ARGV[1]) redis.call('ZADD', '${ALL}', ARGV[2], ARGV[3]) end end `
const SAVE = LIVE + `if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[4] then return 0 end
  local v = tonumber(ARGV[4]) + 1
  redis.call('HSET', KEYS[1], 'v', v, 'text', ARGV[5]) live()
  if ARGV[6] ~= '' then redis.call('RPUSH', '${HANDS}', ARGV[6]) redis.call('LTRIM', '${HANDS}', -5000, -1) end
  redis.call('PUBLISH', '${NEWS}', ARGV[3] .. ' {"v":' .. v .. '}') return 1`
const HEAR = LIVE + `local v = redis.call('HGET', KEYS[1], 'v') if not v then return false end
  if ARGV[5] == '1' then redis.call('ZREM', KEYS[2], ARGV[4]) redis.call('ZADD', KEYS[2], ARGV[2], string.match(ARGV[4], '^%S+')) else redis.call('ZADD', KEYS[2], ARGV[2], ARGV[4]) end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[2] - 86400000) redis.call('EXPIRE', KEYS[2], 86400) live()
  return {v, redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')}`
const MAKE = LIVE + `redis.call('ZREMRANGEBYSCORE', '${ALL}', '-inf', ARGV[2] - ARGV[1] * 1000)
  if redis.call('ZCARD', '${ALL}') >= ${ROOMS} then return 'full' end
  local n = redis.call('INCR', KEYS[2]) if n == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
  if n > ${PER_HOUR} then return 'many' end
  redis.call('HSET', KEYS[1], 'v', 1, 'text', ARGV[4]) live() return ''`
// Name and time, name and time. A script gives them as one row, a plain command as pairs.
const pairs = (l: any[]) => { const row = l.flat(); return Object.fromEntries(row.flatMap((k, i) => (i % 2 ? [] : [[k, Number(row[i + 1])]]))) }

// `forever`: rooms that never go away. A command that can't reach Redis fails at once instead of waiting, so whoever asked can try again
// somewhere that works.
export async function openRedis(url: string, forever: string[] = []): Promise<Store & { close(): void }> {
  const how = { enableOfflineQueue: false, maxRetries: 1e9 }, db = new RedisClient(url, how), ears: ((id: string, m: News) => void)[] = []
  await db.connect()
  const life = (id: string) => (forever.includes(id) ? '0' : String(UNUSED))
  const run = (script: string, keys: string[], args: (string | number)[]) => db.send('EVAL', [script, String(keys.length), ...keys, ...args.map(String)])
  // Listening needs a connection of its own. Bun's client doesn't ask for the news again after it has lost its connection, so a new one
  // is made each time. What's missed in between, every phone finds out with its next hello (hub.ts).
  let ear: RedisClient | null = null, closed = false
  const tune = async () => {
    if (closed) return
    const mine = new RedisClient(url, { ...how, autoReconnect: false })
    let over = false
    const again = () => { if (!over) { over = true; mine.close(); setTimeout(tune, 500) } }
    mine.onclose = again
    try {
      await mine.connect()
      await mine.subscribe(NEWS, (s: string) => { const i = s.indexOf(' '); for (const f of ears) f(s.slice(0, i), JSON.parse(s.slice(i + 1))) })
      ear = mine
    } catch { again() }
  }
  await tune()
  return {
    async load(id) {
      const [room, heard] = await Promise.all([db.send('HMGET', [at(id), 'v', 'text']), db.send('ZRANGE', [there(id), '0', '-1', 'WITHSCORES'])])
      return room[0] == null ? null : { v: Number(room[0]), text: room[1], heard: pairs(heard) }
    },
    save: async (id, was, text, note) => (await run(SAVE, [at(id)], [life(id), Date.now(), id, was, text, note ?? ''])) === 1,
    async hear(id, line, gone = false) {
      const got = await run(HEAR, [at(id), there(id)], [life(id), Date.now(), id, line, gone ? 1 : 0])
      return got && { v: Number(got[0]), heard: pairs(got[1]) }
    },
    shout(id, m) { db.send('PUBLISH', [NEWS, `${id} ${JSON.stringify(m)}`]).catch(() => {}) },
    listen(f) { ears.push(f) },
    make: (id, text, from) => run(MAKE, [at(id), `poker:from:${from}`], [UNUSED, Date.now(), id, text]),
    close() { closed = true; ear?.close(); db.close() },
  }
}
