// The server: pages, new rooms and connections. It holds nothing that matters. Rooms are in Redis (REDIS_URL), so any number of these can
// run side by side and any of them can stop at any moment. People need no account: a browser has a secret token, and the token owns a seat.
import { Hub, type Connection } from './hub'
import { openRedis } from './redis'
import { newId, Room } from './room'
import { Memory } from './store'

const HERE = import.meta.dir
const TABLE_KEY = Bun.env.TABLE_KEY ?? '' // the link of the room that is always there
const TOKEN = /^[0-9a-f]{32}$/
const YEAR = 365 * 86400
const MOST_CONNECTIONS = 24 // to one room
const MOST_KNOWN_ROOMS = 12

// The files beside the server. build.ts writes a fingerprint into each address, so a browser can keep the file for good.
const PICTURES = [
  { file: 'courts.webp', address: 'ARTHASH.webp', type: 'image/webp' },
  { file: 'door.jpg', address: 'DOORHASH.jpg', type: 'image/jpeg' }
]

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  // The link is the key to the table, so it must not travel to other sites or into search results.
  'referrer-policy': 'no-referrer',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff',
  'content-security-policy': [
    "default-src 'none'",
    "script-src 'unsafe-inline'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    'font-src https://fonts.gstatic.com',
    "connect-src 'self'",
    "img-src 'self' data:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'"
  ].join('; ')
}

const NOT_FOUND = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Poker night</title>
<p style="font:500 20px sans-serif;text-align:center;margin-top:40vh"><a href="/" style="color:#17181c">포커 한판 · Poker night</a>`

const randomBytes = () => crypto.getRandomValues(new Uint8Array(16))
const newKey = () => Buffer.from(randomBytes()).toString('base64url')
const newToken = () => Buffer.from(randomBytes()).toString('hex')
// The store only knows a fingerprint of a room's link, so nobody can read links there.
const roomId = (key: string) =>
  new Bun.CryptoHasher('sha256').update(key).digest('hex').slice(0, 40)
// Worked out from the room's own link. So every server leads people to the same next room, and its link is stored nowhere either.
const keyAfter = (key: string) =>
  new Bun.CryptoHasher('sha256')
    .update(`after ${key}`)
    .digest()
    .subarray(0, 16)
    .toString('base64url')

const permanent = TABLE_KEY ? { [roomId(TABLE_KEY)]: () => new Room() } : {}
const store = Bun.env.REDIS_URL
  ? await openRedis(Bun.env.REDIS_URL, Object.keys(permanent))
  : new Memory()
if (!Bun.env.REDIS_URL)
  console.log('no REDIS_URL: rooms are only in the memory of this process')
const hub = new Hub(store, { permanent, links: { idOf: roomId, keyAfter } })

// ---- answers

const replyText = (text: string, status: number) =>
  new Response(text, {
    status,
    headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' }
  })

const replyJson = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } })

// Safari forgets what a page has written down after a week without a visit, but not what a server has told it to keep. So the token that
// owns somebody's seat is also in a cookie, and every visit makes it last another year.
async function servePage(req: Request, status = 200) {
  const page = await Bun.file(`${HERE}/page.html`).text()
  const host = (req.headers.get('host') ?? '').replace(/[^\w.:-]/g, '')
  const kept =
    new Bun.CookieMap(req.headers.get('cookie') ?? '').get('me') ?? ''
  const token = TOKEN.test(kept) ? kept : newToken()
  const secure =
    req.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : ''
  const cookie = `me=${token}; Path=/; Max-Age=${YEAR}; SameSite=Lax${secure}`
  return new Response(page.replaceAll('OGHOST', host), {
    status,
    headers: { ...HEADERS, 'set-cookie': cookie }
  })
}

async function health() {
  if (!TABLE_KEY) return replyText('TABLE_KEY is not set', 500)
  if (!Bun.env.REDIS_URL) return replyText('REDIS_URL is not set', 500) // rooms would be gone with every restart
  await store.load(roomId(TABLE_KEY))
  return replyText('ok', 200)
}

function servePicture(address: string) {
  const picture = PICTURES.find(p => p.address === address)
  if (!picture) return notFound()
  const headers = {
    'content-type': picture.type,
    'cache-control': 'public, max-age=31536000, immutable'
  }
  return new Response(Bun.file(`${HERE}/${picture.file}`), { headers })
}

const notFound = () =>
  new Response(NOT_FOUND, { status: 404, headers: HEADERS })

// ---- rooms

function isFromOurPage(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin) return true // not a browser
  return (
    URL.canParse(origin) && new URL(origin).host === req.headers.get('host')
  )
}

// The host's own front door writes the real address here, over whatever the caller claimed. One house has many version 6 addresses, all
// with the same first half.
function addressOf(req: Request, seen?: string) {
  const address = req.headers.get('x-real-ip') ?? seen ?? ''
  const isVersion6 = address.includes(':') && !address.includes('.')
  return isVersion6 ? address.split(':').slice(0, 4).join(':') : address
}

async function makeRoom(address: string) {
  const key = newKey()
  const refusal = await store.make(roomId(key), new Room().text(), address)
  return refusal ? replyJson({ no: refusal }, 429) : replyJson({ key }, 201)
}

// The title screen asks what has become of the rooms it knows. Their links come in the body, because an address ends up in logs.
async function knownRooms(req: Request) {
  const length = Number(req.headers.get('content-length') ?? Infinity)
  if (length > 1000) return replyText('no', 403)
  const keys: unknown = await req.json().catch(() => null)
  if (!Array.isArray(keys)) return replyText('no', 400)
  const rooms = await Promise.all(
    keys.slice(0, MOST_KNOWN_ROOMS).map(key => hub.look(roomId(String(key))))
  )
  return replyJson(
    rooms.map(room => (!room ? 'gone' : room.isOver() ? 'over' : 'open'))
  )
}

function connect(
  req: Request,
  server: Bun.Server<Partial<Connection>>,
  key: string,
  token: string
) {
  const room = roomId(key)
  if (!TOKEN.test(token)) return replyText('no', 400)
  if (hub.count(room) >= MOST_CONNECTIONS) return replyText('busy', 503)
  const data = { room, key, token, name: newId() }
  const upgraded = server.upgrade(req, { data })
  return upgraded ? undefined : replyText('no', 400)
}

async function answer(req: Request, server: Bun.Server<Partial<Connection>>) {
  const { pathname, search, searchParams } = new URL(req.url)
  const [, first, second = '', third] = pathname.split('/')
  const isPost = req.method === 'POST'
  const isGet = req.method === 'GET' || req.method === 'HEAD'

  if (first === 'health') return health()
  if (first === 'rooms' && isPost) {
    if (!isFromOurPage(req)) return replyText('no', 403)
    if (!second) return makeRoom(addressOf(req, server.requestIP(req)?.address))
    if (second === 'known') return knownRooms(req)
  }
  if (first === 'ws' && second && !third) {
    return isFromOurPage(req)
      ? connect(req, server, second, searchParams.get('me') ?? '')
      : replyText('no', 403)
  }
  if (!isGet) return replyText('no', 405)
  if (first === 'art') return servePicture(second)
  if (first === 't' && third === 'practice') {
    return new Response(null, {
      status: 302,
      headers: { ...HEADERS, location: '/solo' + search }
    })
  }
  if (first === 't' && second && !third)
    return servePage(req, (await hub.look(roomId(second))) ? 200 : 404)
  if (pathname === '/' || pathname === '/solo') return servePage(req)
  return notFound()
}

// ---- running

let stopping = false

const server = Bun.serve<Partial<Connection>>({
  port: Number(Bun.env.PORT ?? 3000),
  async fetch(req, server) {
    try {
      return await answer(req, server)
    } catch (e) {
      console.error('request', req.method, e instanceof Error ? e.message : e)
      return replyText('One moment, please.', 503)
    }
  },
  websocket: {
    maxPayloadLength: 2048,
    idleTimeout: 60,
    sendPings: true,
    open(socket) {
      socket.data.send = text => void socket.send(text)
      socket.data.close = (code, why) => socket.close(code, why)
      hub.enter(socket.data as Connection)
    },
    message(socket, raw) {
      hub.receive(socket.data as Connection, String(raw))
    },
    close(socket) {
      if (!stopping) hub.exit(socket.data as Connection)
    }
  }
})

// Takes nobody new, sends everyone to the server that comes after this one, finishes what was being done, and goes.
async function stop() {
  if (stopping) return
  stopping = true
  const closed = server.stop()
  const tooLong = new Promise(done => setTimeout(done, 5000))
  await Promise.race([Promise.all([hub.stop(), closed]), tooLong])
  process.exit(0)
}
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
console.log(`open on port ${server.port}`)
