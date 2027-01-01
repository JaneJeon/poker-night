// Rooms in Redis. Every step is one script, so it happens whole or not at all, whichever server it comes from.
import { createClient } from '@redis/client'
import { SILENT_AFTER } from './room.ts'
import { HEARD_FOR, RETURN_PROOF_FOR } from './return-proof.ts'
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
const marksKey = (id: string) => `poker:presence:${id}`

// ARGV[1] is how many seconds a room lives after its last use, 0 for one that never goes. ARGV[2] is the time, ARGV[3] the room.
const RENEW = `
  local function renew()
    if tonumber(ARGV[1]) > 0 then
      redis.call('EXPIRE', KEYS[1], ARGV[1])
      redis.call('ZADD', '${ALL_ROOMS}', ARGV[2], ARGV[3])
    end
  end`

// The room, its connection times and presence markers must describe the same instant.
const LOAD = `
  local room = redis.call('HMGET', KEYS[1], 'v', 'text')
  if not room[1] or not room[2] then return false end
  return {room[1], room[2], redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES'), redis.call('HGETALL', KEYS[3])}`

const SAVE = `${RENEW}
  if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[4] then return 0 end
  if ARGV[6] then
    if tonumber(ARGV[9]) > tonumber(ARGV[2]) or tonumber(ARGV[2]) - tonumber(ARGV[9]) >= ${RETURN_PROOF_FOR} then return 0 end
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
    local marks = {}
    for _, token in ipairs(tokens) do
      table.insert(marks, redis.call('HGET', KEYS[3], token) or '')
    end
    table.sort(marks)
    if table.concat(marks, ':') ~= ARGV[10] then return 0 end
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
  if ARGV[5] == '1' then
    redis.call('ZREM', KEYS[2], ARGV[4])
    redis.call('ZADD', KEYS[2], ARGV[2], token)
  else
    redis.call('ZADD', KEYS[2], ARGV[2], ARGV[4])
  end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[2] - ${HEARD_FOR})
  redis.call('EXPIRE', KEYS[2], ${HEARD_FOR / 1000})
  redis.call('HSET', KEYS[3], token, ARGV[6])
  local recent = redis.call('ZRANGE', KEYS[2], 0, -1, 'WITHSCORES')
  local active = {}
  for i = 1, #recent, 2 do active[string.match(recent[i], '^%S+')] = true end
  for _, old in ipairs(redis.call('HKEYS', KEYS[3])) do
    if not active[old] then redis.call('HDEL', KEYS[3], old) end
  end
  redis.call('EXPIRE', KEYS[3], ${HEARD_FOR / 1000})
  renew()
  return {v, recent, redis.call('HGETALL', KEYS[3])}`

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

function namesWithMarks(flat: string[]) {
  const names = flat.filter((_, i) => i % 2 === 0)
  return Object.fromEntries(names.map((name, i) => [name, flat[2 * i + 1]]))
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
      const answer = await run(
        LOAD,
        [roomKey(id), heardKey(id), marksKey(id)],
        []
      )
      if (!answer) return null
      const [v, text, heard, marks] = answer as unknown as [
        string,
        string,
        string[],
        string[]
      ]
      return {
        v: Number(v),
        text,
        heard: namesWithTimes(heard),
        ...(marks.length ? { presenceMarks: namesWithMarks(marks) } : {})
      }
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
              away.observedAt,
              away.marker
            ]
          : [])
      ]
      return (
        (await run(
          SAVE,
          away ? [roomKey(id), heardKey(id), marksKey(id)] : [roomKey(id)],
          args
        )) === 1
      )
    },
    async hear(id, line, ending = false) {
      const args = [
        lifeOf(id),
        Date.now(),
        id,
        line,
        ending ? 1 : 0,
        crypto.randomUUID()
      ]
      const answer = await run(
        HEAR,
        [roomKey(id), heardKey(id), marksKey(id)],
        args
      )
      if (!answer) return null
      const [v, heard, marks] = answer as unknown as [
        string,
        string[],
        string[]
      ]
      return {
        v: Number(v),
        heard: namesWithTimes(heard),
        presenceMarks: namesWithMarks(marks)
      }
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
