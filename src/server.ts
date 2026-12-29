// The server: pages, new rooms and connections. It holds nothing that matters. Rooms are in Redis (REDIS_URL), so any number of these can
// run side by side and any of them can stop at any moment. People need no account: a browser has a secret token, and the token owns a seat.
import { readFile } from 'node:fs/promises'
import { serve, upgradeWebSocket } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono, type Context } from 'hono'
import { compress } from 'hono/compress'
import { getCookie, setCookie } from 'hono/cookie'
import { WebSocketServer } from 'ws'
import { Server as SocketServer } from 'socket.io'
import { Hub, type Connection, type EventConnection } from './hub.ts'
import { idOf, keyAfter, newKey } from './links.ts'
import { openRedis } from './redis.ts'
import { newId, Room } from './room.ts'
import { Memory } from './store.ts'
import type { Ticket, ToBrowser, ToServer } from './wire.ts'

const DIST = `${import.meta.dirname}/../dist` // what Vite makes: the page, and all it needs under names that change when they do
const TABLE_KEY = process.env.TABLE_KEY ?? '' // the link of the room that is always there
const TOKEN = /^[0-9a-f]{32}$/
const YEAR = 365 * 86400
const MOST_CONNECTIONS = 24 // to one room
const MOST_KNOWN_ROOMS = 12
const LONGEST_MESSAGE = 2048
const ASK_EVERY = 30_000
const REFRESH_EVERY = 4000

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

const newToken = () => crypto.randomUUID().replaceAll('-', '')
const permanent = TABLE_KEY ? { [idOf(TABLE_KEY)]: () => new Room() } : {}
const store = process.env.REDIS_URL
  ? await openRedis(process.env.REDIS_URL, Object.keys(permanent))
  : new Memory()
if (!process.env.REDIS_URL)
  console.log('no REDIS_URL: rooms are only in the memory of this process')
const hub = new Hub(store, { permanent, links: { idOf, keyAfter } })

// ---- pages

// Safari forgets what a page has written down after a week without a visit, but not what a server has told it to keep. So the token that
// owns somebody's seat is also in a cookie, and every visit makes it last another year.
async function servePage(
  c: Context,
  status: 200 | 404 = 200,
  entry: 'index.html' | 'table.html' = 'index.html'
) {
  const page = await readFile(`${DIST}/${entry}`, 'utf8')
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
  await store.load(idOf(TABLE_KEY))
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

function sameOrigin(origin: string | undefined, host: string | undefined) {
  if (!origin) return true // not a browser
  return URL.parse(origin)?.host === host
}
function isFromOurPage(c: Context) {
  return sameOrigin(c.req.header('origin'), c.req.header('host'))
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
  const refusal = await store.make(idOf(key), new Room().text(), addressOf(c))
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
    keys.slice(0, MOST_KNOWN_ROOMS).map(key => hub.look(idOf(String(key))))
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
    if (isBusy(idOf(c.req.param('key')))) return c.text('busy', 503, HEADERS)
    await next()
  },
  upgradeWebSocket(c => {
    let connection: Connection
    return {
      onOpen(_, socket) {
        connection = {
          room: idOf(c.req.param('key')!),
          key: c.req.param('key')!,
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
app.get('/new', c => servePage(c, 200, 'table.html'))
app.get('/new/solo', c => servePage(c, 200, 'table.html'))
app.get('/new/t/:key', async c => {
  const room = await hub.look(idOf(c.req.param('key')))
  return servePage(c, room ? 200 : 404, 'table.html')
})
app.get('/t/:key', async c => {
  const room = await hub.look(idOf(c.req.param('key')))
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
    hostname: process.env.POKER_LISTEN_HOST,
    websocket: { server: sockets }
  },
  ({ port }) => console.log(`open on port ${port}`)
)

// The new client uses the same Hub; only what travels on its connection differs.
const io = new SocketServer<
  ToServer,
  ToBrowser<NonNullable<ReturnType<Room['said']>>>,
  Record<string, never>,
  { ticket: Ticket; release: () => void }
>(server, {
  transports: ['websocket'],
  serveClient: false,
  maxHttpBufferSize: LONGEST_MESSAGE,
  pingInterval: 5000,
  pingTimeout: 5000,
  allowRequest: (req, answer) =>
    answer(null, sameOrigin(req.headers.origin, req.headers.host))
})

// A socket whose ticket was accepted is about to enter the Hub, but is not counted there yet.
const pending = new Map<string, number>()
const isBusy = (id: string) =>
  hub.count(id) + (pending.get(id) ?? 0) >= MOST_CONNECTIONS
io.use((socket, next) => {
  const { room, me } = socket.handshake.auth as Record<string, unknown>
  if (
    typeof room !== 'string' ||
    !room ||
    room.length > 256 ||
    typeof me !== 'string' ||
    !TOKEN.test(me)
  )
    return next(new Error('gone'))
  const id = idOf(room)
  void hub
    .look(id)
    .then(known => {
      if (socket.conn.readyState !== 'open') return
      if (!known) return next(new Error('gone'))
      if (isBusy(id)) return next(new Error('busy'))
      pending.set(id, (pending.get(id) ?? 0) + 1)
      let waiting = true
      const release = () => {
        if (!waiting) return
        waiting = false
        const left = pending.get(id)! - 1
        if (left) pending.set(id, left)
        else pending.delete(id)
        socket.conn.off('close', release)
      }
      socket.data.ticket = { room, me }
      socket.data.release = release
      socket.conn.once('close', release)
      next()
    })
    .catch(() => {
      // A server that cannot see the store is not saying that the room doesn't exist. Try again.
      socket.conn.close()
    })
})

io.on('connection', socket => {
  socket.data.release()
  const { room: key, me: token } = socket.data.ticket
  const connection: EventConnection = {
    room: idOf(key),
    key,
    token,
    name: newId(),
    now: now => {
      socket.emit('room', now)
    },
    said: said => {
      socket.emit('said', said)
    },
    glimpse: (who, glimpse) => {
      socket.volatile.emit('glimpse', who, glimpse)
    },
    // Closing the transport lets Socket.IO reconnect. A server disconnect would tell it to stop.
    close: () => socket.conn.close()
  }
  socket.on('say', (say, answer) => {
    if (typeof answer === 'function') void hub.say(connection, say, answer)
  })
  socket.on('next', answer => {
    if (typeof answer === 'function') void hub.next(connection, answer)
  })
  socket.on('show', glimpse => void hub.show(connection, glimpse))
  socket.on('disconnect', () => {
    if (!stopping) void hub.exit(connection)
  })
  void hub.enter(connection)
})

let refreshing = false
const refresh = setInterval(() => {
  if (refreshing) return
  refreshing = true
  void hub
    .refreshEvents()
    .catch(e => console.error('refresh', e))
    .finally(() => {
      refreshing = false
    })
}, REFRESH_EVERY)

let stopping = false

// Takes nobody new, sends everyone to the server that comes after this one, finishes what was being done, and goes.
async function stop() {
  if (stopping) return
  stopping = true
  clearInterval(refresh)
  const closed = new Promise(done => server.close(done))
  const tooLong = new Promise(done => setTimeout(done, 5000))
  await Promise.race([Promise.all([hub.stop(), closed]), tooLong])
  process.exit(0)
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())
