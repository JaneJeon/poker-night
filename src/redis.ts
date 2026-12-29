// Rooms in Redis. Every step is one script, so it happens whole or not at all, whichever server it comes from.
import { RedisClient } from 'bun'
import {
  MOST_ROOMS,
  ROOMS_PER_HOUR,
  type NewsListener,
  type Store
} from './store'

const UNUSED_FOR = 60 * 86400 // seconds until a room nobody opens is gone
const ALL_ROOMS = 'poker:rooms'
const NEWS_CHANNEL = 'poker:news'
const roomKey = (id: string) => `poker:room:${id}`
const heardKey = (id: string) => `poker:here:${id}`

// ARGV[1] is how many seconds a room lives after its last use, 0 for one that never goes. ARGV[2] is the time, ARGV[3] the room.
const RENEW = `
  local function renew()
    if tonumber(ARGV[1]) > 0 then
      redis.call('EXPIRE', KEYS[1], ARGV[1])
      redis.call('ZADD', '${ALL_ROOMS}', ARGV[2], ARGV[3])
    end
  end`

const SAVE = `${RENEW}
  if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[4] then return 0 end
  local v = tonumber(ARGV[4]) + 1
  redis.call('HSET', KEYS[1], 'v', v, 'text', ARGV[5])
  renew()
  redis.call('PUBLISH', '${NEWS_CHANNEL}', ARGV[3] .. ' {"v":' .. v .. '}')
  return 1`

const HEAR = `${RENEW}
  local v = redis.call('HGET', KEYS[1], 'v')
  if not v then return false end
  if ARGV[5] == '1' then
    redis.call('ZREM', KEYS[2], ARGV[4])
    redis.call('ZADD', KEYS[2], ARGV[2], string.match(ARGV[4], '^%S+'))
  else
    redis.call('ZADD', KEYS[2], ARGV[2], ARGV[4])
  end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[2] - 86400000)
  redis.call('EXPIRE', KEYS[2], 86400)
  renew()
  return {v, redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')}`

const MAKE = `${RENEW}
  redis.call('ZREMRANGEBYSCORE', '${ALL_ROOMS}', '-inf', ARGV[2] - ARGV[1] * 1000)
  if redis.call('ZCARD', '${ALL_ROOMS}') >= ${MOST_ROOMS} then return 'full' end
  local made = redis.call('INCR', KEYS[2])
  if made == 1 then redis.call('EXPIRE', KEYS[2], 3600) end
  if made > ${ROOMS_PER_HOUR} then return 'many' end
  redis.call('HSET', KEYS[1], 'v', 1, 'text', ARGV[4])
  renew()
  return ''`

// A script answers with one flat list of names and times, a plain command with pairs of them.
function namesWithTimes(answer: unknown[]) {
  const flat = answer.flat() as string[]
  const names = flat.filter((_, i) => i % 2 === 0)
  return Object.fromEntries(
    names.map((name, i) => [name, Number(flat[2 * i + 1])])
  )
}

// `permanent`: ids of rooms that never go away.
export async function openRedis(
  url: string,
  permanent: string[] = []
): Promise<Store & { close(): void }> {
  // Failing at once lets a browser try again on a server that can reach Redis.
  const options = { enableOfflineQueue: false, maxRetries: 1e9 }
  const db = new RedisClient(url, options)
  await db.connect()
  const listeners: NewsListener[] = []
  let subscriber: RedisClient
  let closed = false

  // Bun's client connects again after losing its connection, but doesn't subscribe again. So each loss gets a new client.
  async function subscribe() {
    subscriber = new RedisClient(url, { ...options, autoReconnect: false })
    subscriber.onclose = () => {
      if (!closed) setTimeout(subscribe, 500)
    }
    try {
      await subscriber.connect()
      await subscriber.subscribe(NEWS_CHANNEL, (message: string) => {
        const space = message.indexOf(' ')
        const news = JSON.parse(message.slice(space + 1))
        listeners.forEach(listener => listener(message.slice(0, space), news))
      })
    } catch {
      subscriber.close()
    }
  }
  await subscribe()

  const run = (script: string, keys: string[], args: (string | number)[]) =>
    db.send('EVAL', [script, String(keys.length), ...keys, ...args.map(String)])
  const lifeOf = (id: string) => (permanent.includes(id) ? 0 : UNUSED_FOR)

  return {
    async load(id) {
      const [room, heard] = await Promise.all([
        db.send('HMGET', [roomKey(id), 'v', 'text']),
        db.send('ZRANGE', [heardKey(id), '0', '-1', 'WITHSCORES'])
      ])
      if (room[0] === null) return null
      return { v: Number(room[0]), text: room[1], heard: namesWithTimes(heard) }
    },
    async save(id, was, text) {
      return (
        (await run(
          SAVE,
          [roomKey(id)],
          [lifeOf(id), Date.now(), id, was, text]
        )) === 1
      )
    },
    async hear(id, line, ending = false) {
      const args = [lifeOf(id), Date.now(), id, line, ending ? 1 : 0]
      const answer = await run(HEAR, [roomKey(id), heardKey(id)], args)
      return (
        answer && { v: Number(answer[0]), heard: namesWithTimes(answer[1]) }
      )
    },
    shout(id, news) {
      db.send('PUBLISH', [NEWS_CHANNEL, `${id} ${JSON.stringify(news)}`]).catch(
        () => {}
      )
    },
    listen(listener) {
      listeners.push(listener)
    },
    make(id, text, address) {
      return run(
        MAKE,
        [roomKey(id), `poker:from:${address}`],
        [UNUSED_FOR, Date.now(), id, text]
      )
    },
    close() {
      closed = true
      subscriber.close()
      db.close()
    }
  }
}
