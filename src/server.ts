// The server: pages, new rooms and connections. It holds nothing that matters. Rooms are in Redis (REDIS_URL), so any number of these can
// run side by side and any of them can stop at any moment. People need no account: a browser has a secret token, and the token owns a seat.
import { createHash, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { serve, upgradeWebSocket } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { compress } from 'hono/compress'
import { getCookie, setCookie } from 'hono/cookie'
import { WebSocketServer } from 'ws'
import { Hub, type Connection } from './hub.ts'
import { openRedis } from './redis.ts'
import { newId, Room } from './room.ts'
import { Memory } from './store.ts'

const DIST = `${import.meta.dirname}/../dist` // what Vite makes: the page, and all it needs under names that change when they do
const TABLE_KEY = process.env.TABLE_KEY ?? '' // the link of the room that is always there
const TOKEN = /^[0-9a-f]{32}$/
const YEAR = 365 * 86400
const MOST_CONNECTIONS = 24 // to one room
const MOST_KNOWN_ROOMS = 12
const LONGEST_MESSAGE = 2048
const ASK_EVERY = 30_000

const HEADERS = {
  'cache-control': 'no-store',
  // The link is the key to the table, so it must not travel to other sites or into search results.
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "connect-src 'self'",
    "img-src 'self' data:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'"
  ].join('; ')
}

const NOT_FOUND = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Poker night</title>
<p style="font:500 20px sans-serif;text-align:center;margin-top:40vh"><a href="/" style="color:#17181c">포커 한판 · Poker night</a>`

const newKey = () => randomBytes(16).toString('base64url')
const newToken = () => randomBytes(16).toString('hex')
// The store only knows a fingerprint of a room's link, so nobody can read links there.
const roomId = (key: string) =>
  createHash('sha256').update(key).digest('hex').slice(0, 40)

const permanent = TABLE_KEY ? { [roomId(TABLE_KEY)]: () => new Room() } : {}
const store = process.env.REDIS_URL
  ? await openRedis(process.env.REDIS_URL, Object.keys(permanent))
  : new Memory()
if (!process.env.REDIS_URL)
  console.log('no REDIS_URL: rooms are only in the memory of this process')
const hub = new Hub(store, { permanent, links: { newKey, idOf: roomId } })

// ---- pages

// Safari forgets what a page has written down after a week without a visit, but not what a server has told it to keep. So the token that
// owns somebody's seat is also in a cookie, and every visit makes it last another year.
async function servePage(c: Context, status: 200 | 404 = 200) {
  const page = await readFile(`${DIST}/index.html`, 'utf8')
  const kept = getCookie(c, 'me') ?? ''
  setCookie(c, 'me', TOKEN.test(kept) ? kept : newToken(), {
    path: '/',
    maxAge: YEAR,
    sameSite: 'Lax',
    secure: c.req.header('x-forwarded-proto') === 'https'
  })
  // Whoever makes a link preview fetches the picture from somewhere else, so it needs the whole address.
  const host = (c.req.header('host') ?? '').replace(/[^\w.:-]/g, '')
  const html = page.replace(
    'property="og:image" content="/',
    `property="og:image" content="https://${host}/`
  )
  return c.html(html, status, HEADERS)
}

const app = new Hono({ strict: false })
app.onError((e, c) => {
  console.error('request', c.req.method, e.message)
  return c.text('One moment, please.', 503, HEADERS)
})
app.notFound(c => c.html(NOT_FOUND, 404, HEADERS))

app.get('/health', async c => {
  if (!TABLE_KEY) return c.text('TABLE_KEY is not set', 500, HEADERS)
  // Rooms would be gone with every restart.
  if (!process.env.REDIS_URL)
    return c.text('REDIS_URL is not set', 500, HEADERS)
  await store.load(roomId(TABLE_KEY))
  return c.text('ok', 200, HEADERS)
})
app.use(
  '/assets/*',
  compress(),
  serveStatic({
    root: DIST,
    onFound: (_, c) =>
      c.header('cache-control', 'public, max-age=31536000, immutable')
  })
)

// ---- rooms

function isFromOurPage(c: Context) {
  const origin = c.req.header('origin')
  if (!origin) return true // not a browser
  return URL.parse(origin)?.host === c.req.header('host')
}

// The host's own front door writes the real address here, over whatever the caller claimed. One house has many version 6 addresses, all
// with the same first half.
function addressOf(c: Context) {
  const seen = getConnInfo(c).remote.address ?? ''
  const address = c.req.header('x-real-ip') ?? seen
  const isVersion6 = address.includes(':') && !address.includes('.')
  return isVersion6 ? address.split(':').slice(0, 4).join(':') : address
}

app.post('/rooms', async c => {
  if (!isFromOurPage(c)) return c.text('no', 403, HEADERS)
  const key = newKey()
  const refusal = await store.make(roomId(key), new Room().text(), addressOf(c))
  return refusal
    ? c.json({ no: refusal }, 429, { 'cache-control': 'no-store' })
    : c.json({ key }, 201, { 'cache-control': 'no-store' })
})

// The title screen asks what has become of the rooms it knows. Their links come in the body, because an address ends up in logs.
app.post('/rooms/known', async c => {
  const length = Number(c.req.header('content-length') ?? Infinity)
  if (!isFromOurPage(c) || length > 1000) return c.text('no', 403, HEADERS)
  const keys = await c.req.json<unknown>().catch(() => null)
  if (!Array.isArray(keys)) return c.text('no', 400, HEADERS)
  const rooms = await Promise.all(
    keys.slice(0, MOST_KNOWN_ROOMS).map(key => hub.look(roomId(String(key))))
  )
  const states = rooms.map(room =>
    !room ? 'gone' : room.isOver() ? 'over' : 'open'
  )
  return c.json(states, 200, { 'cache-control': 'no-store' })
})

app.get(
  '/ws/:key',
  async (c, next) => {
    if (!isFromOurPage(c)) return c.text('no', 403, HEADERS)
    if (!TOKEN.test(c.req.query('me') ?? '')) return c.text('no', 400, HEADERS)
    if (hub.count(roomId(c.req.param('key'))) >= MOST_CONNECTIONS)
      return c.text('busy', 503, HEADERS)
    await next()
  },
  upgradeWebSocket(c => {
    let connection: Connection
    return {
      onOpen(_, socket) {
        connection = {
          room: roomId(c.req.param('key')!),
          token: c.req.query('me')!,
          name: newId(),
          send: text => socket.send(text),
          close: (code, why) => socket.close(code, why)
        }
        void hub.enter(connection)
      },
      onMessage(e) {
        void hub.receive(connection, e.data as string)
      },
      onClose() {
        if (!stopping) void hub.exit(connection)
      }
    }
  })
)

app.on(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], '*', c =>
  c.text('no', 405, HEADERS)
)

// ---- addresses of the page

app.use(compress())
app.get('/', c => servePage(c))
app.get('/solo', c => servePage(c))
app.get('/t/:key', async c => {
  const room = await hub.look(roomId(c.req.param('key')))
  return servePage(c, room ? 200 : 404)
})
app.get('/t/:key/practice', c => {
  for (const [name, value] of Object.entries(HEADERS)) c.header(name, value)
  return c.redirect('/solo' + new URL(c.req.url).search)
})

// ---- running

// A phone that goes without a word never closes its connection. So all of them are asked twice a minute, and one that hasn't answered
// by the next time is closed from here.
const sockets = new WebSocketServer({
  noServer: true,
  maxPayload: LONGEST_MESSAGE
})
const silent = new WeakSet<object>()
sockets.on('connection', socket => {
  socket.on('pong', () => silent.delete(socket))
})
setInterval(() => {
  for (const socket of sockets.clients) {
    if (silent.has(socket)) {
      socket.terminate()
      continue
    }
    silent.add(socket)
    socket.ping()
  }
}, ASK_EVERY)

const server = serve(
  {
    fetch: app.fetch,
    port: Number(process.env.PORT ?? 3000),
    websocket: { server: sockets }
  },
  ({ port }) => console.log(`open on port ${port}`)
)

let stopping = false

// Takes nobody new, sends everyone to the server that comes after this one, finishes what was being done, and goes.
async function stop() {
  if (stopping) return
  stopping = true
  const closed = new Promise(done => server.close(done))
  const tooLong = new Promise(done => setTimeout(done, 5000))
  await Promise.race([Promise.all([hub.stop(), closed]), tooLong])
  process.exit(0)
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())
