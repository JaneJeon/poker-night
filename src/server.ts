// The server: pages, new rooms and connections. It holds nothing that matters. Rooms are in Redis (REDIS_URL), so any number of these can
// run side by side and any of them can stop at any moment. People need no account: a browser has a secret token, and the token owns a seat.
import { Hub, type Line } from './hub'
import { openRedis } from './redis'
import { newId, Room } from './room'
import { Memory } from './store'

const KEY = Bun.env.TABLE_KEY ?? ''
const HERE = import.meta.dir, FILES: Record<string, [string, string, string]> = { art: ['courts.webp', 'ARTHASH.webp', 'image/webp'], door: ['door.jpg', 'DOORHASH.jpg', 'image/jpeg'] } // the file beside the server, the name it's known by (which changes when it does), and what it is
// A room's link is the only key to it. In the store a room goes by a fingerprint of that key, so nobody can read links there.
const roomId = (key: string) => new Bun.CryptoHasher('sha256').update(key).digest('hex').slice(0, 40)
const FAMILY = KEY ? roomId(KEY) : ''
const store = Bun.env.REDIS_URL ? await openRedis(Bun.env.REDIS_URL, [FAMILY]) : new Memory()
if (!Bun.env.REDIS_URL) console.log('no REDIS_URL: rooms are only in the memory of this process')
const hub = new Hub(store, KEY ? { [FAMILY]: () => Object.assign(new Room(), { log: true }) } : {})

const headers = {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
  // The link is the key to the table, so it must not travel to other sites or into search results.
  'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}
const reply = (text: string, status: number) => new Response(text, { status, headers: { ...headers, 'content-type': 'text/plain; charset=utf-8' } })
let page = '' // read once, the first time someone asks
// Safari forgets what a page has written down after a week without a visit, but not what a server has told it to keep. So the token that
// owns somebody's seat is also in a cookie, and every visit makes it last another year.
async function servePage(req: Request, status = 200) {
  page ||= await Bun.file(`${HERE}/page.html`).text()
  const token = /(?:^|; )me=([0-9a-f]{32})(?:;|$)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
  const safe = req.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : ''
  return new Response(page.replaceAll('OGHOST', (req.headers.get('host') ?? '').replace(/[^\w.:-]/g, '')), { status, headers: { ...headers, 'set-cookie': `me=${token}; Path=/; Max-Age=31536000; SameSite=Lax${safe}` } })
}
// Only our own pages may talk to us from a browser.
const ours = (req: Request) => { const from = req.headers.get('origin'); try { return !from || new URL(from).host === req.headers.get('host') } catch { return false } }
// Who is asking. The host's own front door writes the real address here, over whatever the caller claimed.
const from = (req: Request, seen?: string) => { const a = req.headers.get('x-real-ip') ?? seen ?? ''; return a.includes(':') && !a.includes('.') ? a.split(':').slice(0, 4).join(':') : a }

const server = Bun.serve<{ id: string; token: string; line: Line | null }>({
  port: Number(Bun.env.PORT ?? 3000),
  async fetch(req, srv) {
    const url = new URL(req.url), [, dir, key = '', sub] = url.pathname.split('/')
    try {
      if (dir === 'health') {
        if (!KEY) return reply('TABLE_KEY is not set', 500)
        if (!Bun.env.REDIS_URL) return reply('REDIS_URL is not set', 500) // rooms would be gone with every restart
        await store.load(FAMILY)
        return reply('ok', 200)
      }
      const pic = dir === 'art' && Object.values(FILES).find(f => f[1] === key)
      if (pic) return new Response(Bun.file(`${HERE}/${pic[0]}`), { headers: { 'content-type': pic[2], 'cache-control': 'public, max-age=31536000, immutable' } })
      if (dir === 'rooms' && !key && req.method === 'POST') {
        if (!ours(req)) return reply('no', 403)
        const fresh = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')
        const no = await store.make(roomId(fresh), new Room().text(), from(req, srv.requestIP(req)?.address))
        return Response.json(no ? { no } : { key: fresh }, { status: no ? 429 : 201, headers: { 'cache-control': 'no-store' } })
      }
      if (dir === 'ws' && key && !sub) {
        if (!ours(req)) return reply('no', 403)
        const token = url.searchParams.get('me') ?? '', id = roomId(key)
        if (!/^[0-9a-f]{32}$/.test(token)) return reply('no', 400)
        if (hub.count(id) >= 24) return reply('busy', 503)
        return srv.upgrade(req, { data: { id, token, line: null } }) ? undefined : reply('no', 400)
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return reply('no', 405)
      if (dir === 't' && sub === 'practice') return new Response(null, { status: 302, headers: { ...headers, location: '/solo' + url.search } })
      if (dir === 't' && key && !sub) return servePage(req, (await hub.look(roomId(key))) ? 200 : 404)
      if (url.pathname === '/' || url.pathname === '/solo') return servePage(req)
      return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>Poker night</title><p style="font:500 20px sans-serif;text-align:center;margin-top:40vh"><a href="/" style="color:#17181c">포커 한판 · Poker night</a>', { status: 404, headers })
    } catch (e) {
      console.error('request', dir, e instanceof Error ? e.message : e)
      return reply('One moment, please.', 503)
    }
  },
  websocket: {
    maxPayloadLength: 2048, idleTimeout: 60, sendPings: true,
    open(s) { hub.enter((s.data.line = { id: s.data.id, token: s.data.token, name: newId(), send: t => s.send(t), close: (code, why) => s.close(code, why) })) },
    message(s, raw) { if (s.data.line) hub.hear(s.data.line, String(raw)) },
    close(s) { if (s.data.line) hub.exit(s.data.line, stopping) },
  },
})
// Told to stop: take nobody new, send everyone to the server that comes after this one, finish what was being done, and go.
let stopping = false
for (const sign of ['SIGTERM', 'SIGINT'] as const) process.on(sign, async () => {
  if (stopping) return
  stopping = true
  const closed = server.stop()
  await Promise.race([Promise.all([hub.stop(), closed]), new Promise(go => setTimeout(go, 5000))])
  process.exit(0)
})
console.log(`open on port ${server.port}`)
