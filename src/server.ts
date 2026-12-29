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
import { Hub, type Line } from './hub.ts'
import { openRedis } from './redis.ts'
import { newId, Room } from './room.ts'
import { Memory } from './store.ts'

const KEY = process.env.TABLE_KEY ?? ''
const DIST = `${import.meta.dirname}/../dist` // what Vite makes: the page, and everything it needs under names that change when they do
// A room's link is the only key to it. In the store a room goes by a fingerprint of that key, so nobody can read links there.
const roomId = (key: string) =>
  createHash('sha256').update(key).digest('hex').slice(0, 40)
const FAMILY = KEY ? roomId(KEY) : ''
const store = process.env.REDIS_URL
  ? await openRedis(process.env.REDIS_URL, [FAMILY])
  : new Memory()
if (!process.env.REDIS_URL)
  console.log('no REDIS_URL: rooms are only in the memory of this process')
const hub = new Hub(
  store,
  KEY ? { [FAMILY]: () => Object.assign(new Room(), { log: true }) } : {}
)

const headers = {
  // The link is the key to the table, so it must not travel to other sites or into search results.
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
}
let page = '' // read once, the first time someone asks
// Safari forgets what a page has written down after a week without a visit, but not what a server has told it to keep. So the token that
// owns somebody's seat is also in a cookie, and every visit makes it last another year.
async function thePage(c: Context, status: 200 | 404 = 200) {
  page ||= await readFile(`${DIST}/index.html`, 'utf8')
  const known = getCookie(c, 'me')
  const token =
    known && /^[0-9a-f]{32}$/.test(known)
      ? known
      : randomBytes(16).toString('hex')
  setCookie(c, 'me', token, {
    path: '/',
    maxAge: 31536000,
    sameSite: 'Lax',
    secure: c.req.header('x-forwarded-proto') === 'https'
  })
  // Whoever makes a link preview fetches the picture from somewhere else, so it needs the whole address.
  const host = (c.req.header('host') ?? '').replace(/[^\w.:-]/g, '')
  return c.html(
    page.replace(
      'property="og:image" content="/',
      () => `property="og:image" content="https://${host}/`
    ),
    status,
    headers
  )
}
// Only our own pages may talk to us from a browser.
const ours = (c: Context) => {
  const from = c.req.header('origin')
  return !from || URL.parse(from)?.host === c.req.header('host')
}
// Who is asking. The host's own front door writes the real address here, over whatever the caller claimed.
const from = (c: Context) => {
  const a = c.req.header('x-real-ip') ?? getConnInfo(c).remote.address ?? ''
  return a.includes(':') && !a.includes('.')
    ? a.split(':').slice(0, 4).join(':')
    : a
}

const connect = upgradeWebSocket(c => {
  const id = c.get('id') as string
  const token = c.req.query('me')!
  let line: Line
  return {
    onOpen(_, ws) {
      line = {
        id,
        token,
        name: newId(),
        send: t => ws.send(t),
        close: (code, why) => ws.close(code, why)
      }
      void hub.enter(line)
    },
    onMessage(e) {
      void hub.hear(line, e.data as string)
    },
    onClose() {
      void hub.exit(line, stopping)
    }
  }
})

const app = new Hono<{ Variables: { id: string } }>({ strict: false })
app.onError((e, c) => {
  console.error('request', c.req.path.split('/')[1], e.message)
  return c.text('One moment, please.', 503, headers)
})
app.get('/health', async c => {
  if (!KEY) return c.text('TABLE_KEY is not set', 500, headers)
  // Rooms would be gone with every restart.
  if (!process.env.REDIS_URL)
    return c.text('REDIS_URL is not set', 500, headers)
  await store.load(FAMILY)
  return c.text('ok', 200, headers)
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
app.post('/rooms', async c => {
  if (!ours(c)) return c.text('no', 403, headers)
  const fresh = randomBytes(16).toString('base64url')
  const no = await store.make(roomId(fresh), new Room().text(), from(c))
  return c.json(no ? { no } : { key: fresh }, no ? 429 : 201, {
    'cache-control': 'no-store'
  })
})
app.get(
  '/ws/:key',
  async (c, next) => {
    if (!ours(c)) return c.text('no', 403, headers)
    const id = roomId(c.req.param('key'))
    if (!/^[0-9a-f]{32}$/.test(c.req.query('me') ?? ''))
      return c.text('no', 400, headers)
    if (hub.count(id) >= 24) return c.text('busy', 503, headers)
    c.set('id', id)
    await next()
  },
  connect
)
app.on(['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'], '*', c =>
  c.text('no', 405, headers)
)
app.use(compress())
app.get('/t/:key/practice', c => {
  for (const [k, v] of Object.entries(headers)) c.header(k, v)
  return c.redirect('/solo' + new URL(c.req.url).search, 302)
})
app.get('/t/:key', async c =>
  thePage(c, (await hub.look(roomId(c.req.param('key')))) ? 200 : 404)
)
app.get('/', c => thePage(c)).get('/solo', c => thePage(c))
app.notFound(c =>
  c.html(
    '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Poker night</title><p style="font:500 20px sans-serif;text-align:center;margin-top:40vh"><a href="/" style="color:#17181c">포커 한판 · Poker night</a>',
    404,
    headers
  )
)

// A phone that goes without a word never closes its connection. So all of them are asked twice a minute, and one that hasn't answered
// by the next time is closed from here.
const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 })
const silent = new WeakSet<object>()
sockets.on('connection', ws => {
  ws.on('pong', () => silent.delete(ws))
})
setInterval(() => {
  for (const ws of sockets.clients) {
    if (silent.has(ws)) {
      ws.terminate()
      continue
    }
    silent.add(ws)
    ws.ping()
  }
}, 30e3)

const server = serve(
  {
    fetch: app.fetch,
    port: Number(process.env.PORT ?? 3000),
    websocket: { server: sockets }
  },
  at => console.log(`open on port ${at.port}`)
)
// Told to stop: take nobody new, send everyone to the server that comes after this one, finish what was being done, and go.
let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  const closed = new Promise(go => server.close(go))
  await Promise.race([
    Promise.all([hub.stop(), closed]),
    new Promise(go => setTimeout(go, 5000))
  ])
  process.exit(0)
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())
