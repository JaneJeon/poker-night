// One process, one family table, everything in memory with a copy on disk after each change.
// People need no account: a browser gets a secret token, and the token owns a seat.
import * as E from './engine'
import { choose, decide, STYLES } from './bot'

const KEY = Bun.env.TABLE_KEY ?? ''
const DIR = Bun.env.DATA_DIR ?? '/data'
// The page and the picture of the court figures sit beside the table on disk, too big for this file. Their
// fingerprints are written in here when it's built, and nothing else is ever accepted or served as them.
const FILES: Record<string, string> = { page: Bun.env.PAGE ?? 'PAGEHASH', art: Bun.env.ART ?? 'ARTHASH', door: Bun.env.DOOR ?? 'DOORHASH' } // PAGE and ART can be set to a newer file's fingerprint without touching this code
const NIGHT = 6 * 3600e3 // a gap this long means a new evening
// There are no time limits: at a family table people talk. The others may go on without someone only when that
// person's phone is really gone, and then it's still up to them.
const GONE = 4e3
const QUIET = 10e3 // a phone says hello every few seconds; one that has been silent this long isn't there

const rng: E.Rng = n => {
  const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1)
  do crypto.getRandomValues(box); while (box[0] >= limit)
  return box[0] % n
}
const fs = process.getBuiltinModule('fs')
const BOOT = Date.now() // after a restart, give everyone time to reconnect
const id = () => [...crypto.getRandomValues(new Uint8Array(9))].map(b => b.toString(36).padStart(2, '0')).join('')

type Socket = Bun.ServerWebSocket<{ token: string; room: Room; at: number }>
class Room {
  t = E.newTable()
  owners: Record<string, string> = {} // token -> player id
  before: Record<string, string> = {} // browsers that had a seat until someone claimed it from another one
  sockets = new Set<Socket>()
  left: Record<string, number> = {} // player id -> when they dropped off
  timer: Timer | null = null
  used = Date.now()
  constructor(public file: string | null, public practice = false) {}

  static async open(file: string) {
    const r = new Room(file)
    const f = Bun.file(file)
    if (await f.exists()) Object.assign(r, await f.json())
    return r
  }
  save = Promise.resolve()
  store() {
    if (!this.file) return
    const file = this.file, body = JSON.stringify({ t: this.t, owners: this.owners, before: this.before })
    // Write beside it, then swap, so a crash can never leave half a file.
    this.save = this.save.then(async () => {
      await Bun.write(file + '.new', body)
      fs.renameSync(file + '.new', file)
    }).catch(e => console.error('could not save', e))
  }
  isBot = (p: string) => p.startsWith('~')
  online = (p: string) => this.isBot(p) || [...this.sockets].some(s => this.owners[s.data.token] === p && Date.now() - s.data.at < QUIET)
  waitingOn() {
    const h = this.t.hand
    if (!h || h.over) return []
    return h.street === 0 ? h.seats.filter(s => !s.folded && !s.pick).map(s => s.id) : [h.seats[h.turn].id]
  }
  // The winner deals. If they've left the table, anyone may.
  mayDeal(me: string | null) {
    const { hand, dealer } = this.t, d = this.t.players.find(p => p.id === dealer)
    return !hand?.over || !d || d.id === me || d.away || this.isBot(d.id) || !this.online(d.id)
  }
  // A phone that locks or loses its signal goes silent long before its connection closes, and the others should know.
  there: Record<string, boolean> = {}
  roll() {
    let news = false
    for (const { id } of this.t.players) {
      const on = this.online(id)
      if (this.there[id] !== undefined && this.there[id] !== on) { news = true; if (!on) this.left[id] = Date.now() }
      this.there[id] = on
    }
    if (news) this.changed(false)
  }
  maySkip(p: string) { return this.waitingOn().includes(p) && this.goneFor(p) > GONE }
  goneFor = (p: string) => (this.online(p) ? -1 : Date.now() - Math.max(this.left[p] ?? 0, BOOT + 15e3))
  send(s: Socket) {
    const me = this.owners[s.data.token] ?? null, now = Date.now()
    s.send(JSON.stringify({
      ...E.view(this.t, me, this.online), me, practice: this.practice, was: me ? null : this.before[s.data.token] ?? null,
      // Milliseconds from now, so nobody's clock has to be right.
      skipIn: Object.fromEntries(this.waitingOn().filter(p => p !== me && !this.online(p)).map(p => [p, Math.max(0, GONE - this.goneFor(p))])),
      dealIn: this.mayDeal(me) ? 0 : 1e9,
    }))
  }
  // Chips someone has picked up but not bet yet. Everyone sees that at a real table.
  hold(from: Socket, x: unknown) {
    const me = this.owners[from.data.token], h = this.t.hand, o = me && E.options(this.t, me)
    if (h && o && o.max && Number.isInteger(x)) this.lift(me, Math.max(0, Math.min(x as number, o.max - h.high)), from)
  }
  lift(id: string, x: number, from?: Socket) {
    const { no, n } = this.t.hand!
    for (const s of this.sockets) if (s !== from) s.send(JSON.stringify({ held: { id, no, n, x } }))
  }
  // Call after any change to the table.
  changed(moved = true) {
    if (moved) this.t.v++
    for (const s of this.sockets) this.send(s)
    this.store()
    if (this.practice) this.bots()
  }
  bots() {
    clearTimeout(this.timer!)
    const who = this.waitingOn().find(this.isBot)
    if (!who || !this.sockets.size) return
    const h = this.t.hand!, s = h.seats.find(s => s.id === who)!
    // Long enough for the last move to be seen first, and for the chips to be seen coming off the stack.
    const wait = h0(this) ? 700 + rng(900) : 1900 + rng(700), move = h0(this) ? null : decide(E.view(this.t, who, this.online), who, STYLES[+who[1]], rng)
    if (move?.k === 'raise' && move.to! > h.high) setTimeout(() => this.t.hand === h && this.waitingOn().includes(who) && this.lift(who, move.to! - h.high), wait)
    this.timer = setTimeout(() => {
      if (move) E.act(this.t, who, move)
      else E.pick(this.t, who, choose(s.down))
      this.changed()
    }, wait + (move?.k === 'raise' ? 1000 : 0))
  }
  freshNight() {
    if (this.practice || !this.t.at || Date.now() - this.t.at < NIGHT) return
    if (!this.t.hands && !this.t.hand) return
    E.abandon(this.t)
    E.endNight(this.t, '')
    this.store()
  }
}
const h0 = (r: Room) => r.t.hand?.street === 0

type Msg = Record<string, any>
function handle(room: Room, s: Socket, m: Msg) {
  const { t } = room, token = s.data.token, me = room.owners[token]
  const seated = me && t.players.some(p => p.id === me)
  room.used = Date.now()
  if (m.t === 'sit' && !seated) {
    const name = String(m.name ?? '').replace(/[\p{C}\s]+/gu, ' ').replace(/^[~ ]+/, '').slice(0, 14).trim()
    if (!name) throw new E.Nope('name')
    if (t.players.some(p => p.name === name)) throw new E.Nope('taken')
    const p = id()
    E.sit(t, p, name)
    room.owners[token] = p
  } else if (m.t === 'claim' && !seated) {
    // "That's me", from a new phone or browser. Only for a seat nobody is using right now, except that
    // a browser that had the seat before can always have it back.
    const p = t.players.find(p => p.id === m.id)
    if (!p || room.isBot(p.id) || (room.online(p.id) && room.before[token] !== p.id)) throw new E.Nope('taken')
    for (const k in room.owners) if (room.owners[k] === p.id) { delete room.owners[k]; room.before[k] = p.id }
    room.owners[token] = p.id
    delete room.before[token]
    t.news = { n: (t.news?.n ?? 0) + 1, k: 'back', who: p.id }
  } else if (!seated) throw new E.Nope('seat')
  else if (m.t === 'deal') {
    if (!room.mayDeal(me)) throw new E.Nope('wait')
    room.freshNight()
    if (room.practice) for (const p of t.players) if (p.chips < 1) E.restack(t, p.id)
    E.deal(t, t.players.filter(p => room.online(p.id)).map(p => p.id), rng, Date.now())
  } else if (m.t === 'pick') {
    if (t.hand?.no !== m.no) throw new E.Nope('late')
    E.pick(t, me, m.cards)
  } else if (m.t === 'act') {
    if (t.hand?.no !== m.no || t.hand?.n !== m.n) throw new E.Nope('late')
    E.act(t, me, m.move)
  } else if (m.t === 'skip') {
    if (!room.maySkip(m.id)) throw new E.Nope('wait')
    E.skip(t, m.id)
  } else if (m.t === 'show') E.show(t, me)
  else if (m.t === 'stack') E.restack(t, me)
  else if (m.t === 'away') t.players.find(p => p.id === me)!.away = !!m.on
  else if (m.t === 'night') E.endNight(t, me)
  else if (m.t === 'remove') {
    if (m.id !== me && room.online(m.id)) throw new E.Nope('taken')
    E.leave(t, m.id)
    for (const o of [room.owners, room.before]) for (const k in o) if (o[k] === m.id) delete o[k]
  } else throw new E.Nope('bad')
  room.changed(!['show', 'stack', 'away', 'sit', 'claim', 'remove'].includes(m.t))
}

const family = KEY ? await Room.open(`${DIR}/table.json`) : null
const practice = new Map<string, Room>()
function practiceRoom(token: string) {
  let r = practice.get(token)
  if (!r) {
    for (const [k, v] of practice) if (!v.sockets.size && Date.now() - v.used > 3600e3) practice.delete(k)
    if (practice.size >= 40) return null
    r = new Room(null, true)
    const me = id()
    E.sit(r.t, me, '~me')
    STYLES.forEach((_, i) => E.sit(r!.t, `~${i}`, `~${i + 1}`))
    r.owners[token] = me
    practice.set(token, r)
  }
  return r
}

const headers = {
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
  // The link is the key to the table, so it must not travel to other sites or into search results.
  'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
}
const door = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>가족 포커 · Family poker</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;background:#e4e3df;color:#17181c;font:500 20px/1.5 sans-serif;text-align:center;padding:24px">
<p>가족에게 받은 링크로 들어와 주세요.<p>Open the link your family sent you.`

// Anyone may offer the picture, but only the exact file this code was built with is ever kept.
const hash = (b: ArrayBuffer) => new Bun.CryptoHasher('sha256').update(b).digest('hex')
const stored = (kind: string) => Bun.file(`${DIR}/${kind}-${FILES[kind].slice(0, 16)}`)
async function keep(req: Request, kind: string) {
  if (Number(req.headers.get('content-length') ?? 1e9) > 6e5) return new Response('too big', { status: 413 })
  const body = await req.arrayBuffer()
  if (hash(body) !== FILES[kind]) return new Response('not that file', { status: 403 })
  await Bun.write(stored(kind), body)
  return new Response('kept')
}
let page = '' // read once, the first time someone asks
async function servePage(host: string) {
  if (!page && (await stored('page').exists())) page = await stored('page').text()
  return page ? new Response(page.replaceAll('OGHOST', host), { headers }) : new Response('One moment, the table is being set up.', { status: 503, headers: { 'retry-after': '20' } })
}

const server = Bun.serve<{ token: string; room: Room; at: number }>({
  port: Number(Bun.env.PORT ?? 3000),
  fetch(req, srv) {
    const url = new URL(req.url), [, dir, key, sub] = url.pathname.split('/')
    if (url.pathname === '/health') return new Response(family ? 'ok' : 'TABLE_KEY is not set', { status: family ? 200 : 500 })
    if (dir === 'files' && FILES[key] && req.method === 'PUT') return keep(req, key)
    const pic = dir === 'art' && (key === FILES.art.slice(0, 16) + '.webp' ? 'art' : key === FILES.door.slice(0, 16) + '.jpg' ? 'door' : '')
    if (pic) {
      const file = stored(pic)
      return file.exists().then(ok => (ok ? new Response(file, { headers: { 'content-type': pic === 'art' ? 'image/webp' : 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' } }) : new Response('no picture', { status: 404 })))
    }
    const known = !!family && key === KEY
    if (dir === 'ws' && known) {
      const from = req.headers.get('origin')
      if (from && new URL(from).host !== req.headers.get('host')) return new Response('no', { status: 403 })
      const token = url.searchParams.get('me') ?? ''
      if (!/^[0-9a-f]{32}$/.test(token)) return new Response('no', { status: 400 })
      const room = sub === 'practice' ? practiceRoom(token) : family!
      if (!room || room.sockets.size >= 24) return new Response('busy', { status: 503 })
      return srv.upgrade(req, { data: { token, room, at: Date.now() } }) ? undefined : new Response('no', { status: 400 })
    }
    if (dir === 't' && known && (!sub || sub === 'practice')) return servePage(req.headers.get('host') ?? '')
    return new Response(door, { status: url.pathname === '/' ? 200 : 404, headers })
  },
  websocket: {
    maxPayloadLength: 2048, idleTimeout: 60, sendPings: true,
    open(s) {
      const { room } = s.data
      room.freshNight()
      room.sockets.add(s)
      room.changed(false)
    },
    message(s, raw) {
      const { room } = s.data
      s.data.at = Date.now()
      try {
        const m = JSON.parse(String(raw))
        if (m.t === 'hi') return s.send('{"hi":1}')
        if (m.t === 'hold') return room.hold(s, m.x)
        handle(room, s, m)
      } catch (e) {
        if (!(e instanceof E.Nope)) console.error(e)
        s.send(JSON.stringify({ no: e instanceof E.Nope ? e.message : 'bad' }))
        room.send(s)
      }
    },
    close(s) {
      const { room, token } = s.data, p = room.owners[token]
      room.sockets.delete(s)
      if (p && !room.online(p)) room.left[p] = Date.now()
      room.changed(false)
    },
  },
})
setInterval(() => family?.roll(), 3000)
process.on('SIGTERM', async () => { await family?.save; server.stop(true); process.exit(0) })
console.log(`table is open on port ${server.port}`)
