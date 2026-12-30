// Rooms in Redis. Every step is one script, so it happens whole or not at all, whichever server it comes from.
import { createClient } from '@redis/client'
import { SILENT_AFTER } from './room.ts'
import { HEARD_FOR } from './return-proof.ts'
import {
  MOST_ROOMS,
  ROOMS_PER_HOUR,
  type News,
  type NewsListener,
  type Refusal,
  type Store
} from './store.ts'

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
  if ARGV[6] then
    if tonumber(ARGV[9]) > tonumber(ARGV[2]) or tonumber(ARGV[2]) - tonumber(ARGV[9]) >= ${HEARD_FOR} then return 0 end
    local seen = 0
    local tokens = cjson.decode(ARGV[7])
    local lines = redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')
    for i = 1, #lines, 2 do
      local line = lines[i]
      local token = string.match(line, '^%S+')
      for _, wanted in ipairs(tokens) do
        if token == wanted then
          local at = tonumber(lines[i+1])
          seen = math.max(seen, at)
          if string.find(line, ' ', 1, true) and tonumber(ARGV[2]) - at < tonumber(ARGV[8]) then
            return 0
          end
        end
      end
    end
    if seen ~= tonumber(ARGV[6]) then return 0 end
  end
  local v = tonumber(ARGV[4]) + 1
  redis.call('HSET', KEYS[1], 'v', v, 'text', ARGV[5])
  renew()
  redis.call('PUBLISH', '${NEWS_CHANNEL}', ARGV[3] .. ' {"v":' .. v .. '}')
  return 1`

const HEAR = `${RENEW}
  local v = redis.call('HGET', KEYS[1], 'v')
  if not v then return false end
  local token = string.match(ARGV[4], '^%S+')
  local at = tonumber(ARGV[2])
  local recent = redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')
  for i = 1, #recent, 2 do
    if string.match(recent[i], '^%S+') == token then
      at = math.max(at, tonumber(recent[i+1]) + 1)
    end
  end
  if ARGV[5] == '1' then
    redis.call('ZREM', KEYS[2], ARGV[4])
    redis.call('ZADD', KEYS[2], at, token)
  else
    redis.call('ZADD', KEYS[2], at, ARGV[4])
  end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[2] - ${HEARD_FOR})
  redis.call('EXPIRE', KEYS[2], ${HEARD_FOR / 1000})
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

// A script answers with one flat list of names and times.
function namesWithTimes(flat: string[]) {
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
  const db = createClient({
    url,
    // Failing at once lets a browser try again on a server that can reach Redis.
    disableOfflineQueue: true,
    socket: { reconnectStrategy: tries => Math.min(50 * 2 ** tries, 1000) }
  })
  db.on('error', (e: Error) => console.error('redis', e.message))
  await db.connect()

  // Listening needs a connection of its own.
  const listeners: NewsListener[] = []
  const subscriber = db.duplicate()
  subscriber.on('error', (e: Error) => console.error('redis news', e.message))
  await subscriber.connect()
  await subscriber.subscribe(NEWS_CHANNEL, message => {
    const space = message.indexOf(' ')
    const news = JSON.parse(message.slice(space + 1)) as News
    listeners.forEach(listener => listener(message.slice(0, space), news))
  })

  const run = (script: string, keys: string[], args: (string | number)[]) =>
    db.eval(script, { keys, arguments: args.map(String) })
  const lifeOf = (id: string) => (permanent.includes(id) ? 0 : UNUSED_FOR)

  return {
    async load(id) {
      const [[v, text], heard] = await Promise.all([
        db.hmGet(roomKey(id), ['v', 'text']),
        db.zRangeWithScores(heardKey(id), 0, -1)
      ])
      if (v === null || text === null) return null
      const times = heard.map(({ value, score }) => [value, score] as const)
      return { v: Number(v), text, heard: Object.fromEntries(times) }
    },
    async save(id, was, text, away) {
      const args = [
        lifeOf(id),
        Date.now(),
        id,
        was,
        text,
        ...(away
          ? [
              away.seen,
              JSON.stringify(away.tokens),
              SILENT_AFTER,
              away.observedAt
            ]
          : [])
      ]
      return (
        (await run(
          SAVE,
          away ? [roomKey(id), heardKey(id)] : [roomKey(id)],
          args
        )) === 1
      )
    },
    async hear(id, line, ending = false) {
      const args = [lifeOf(id), Date.now(), id, line, ending ? 1 : 0]
      const answer = await run(HEAR, [roomKey(id), heardKey(id)], args)
      if (!answer) return null
      const [v, heard] = answer as unknown as [string, string[]]
      return { v: Number(v), heard: namesWithTimes(heard) }
    },
    shout(id, news) {
      // News may get lost.
      db.publish(NEWS_CHANNEL, `${id} ${JSON.stringify(news)}`).catch(() => {})
    },
    listen(listener) {
      listeners.push(listener)
    },
    async make(id, text, address) {
      const keys = [roomKey(id), `poker:from:${address}`]
      const args = [UNUSED_FOR, Date.now(), id, text]
      return (await run(MAKE, keys, args)) as Refusal
    },
    close() {
      subscriber.destroy()
      db.destroy()
    }
  }
}
