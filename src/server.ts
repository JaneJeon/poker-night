// One process, one family table, everything in memory with a copy on disk after each change.
// People need no account: a browser gets a secret token, and the token owns a seat.
import * as E from './engine'
import { choose, decide, fit, STYLES } from './bot'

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
    // A table saved before chips had colours: hand out the same amounts in the fewest chips, and drop any open hand.
    const { t } = r
    if (!t.in) { if (E.playing(t)) for (const s of t.hand!.seats) E.player(t, s.id).chips += s.paid; t.hand = null; t.in = []; for (const p of t.players) p.has = p.chips === E.STACK ? [...E.CASE] : [Math.floor(p.chips / 50), Math.floor((p.chips % 50) / 10), p.chips % 10] }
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
    if (!h || h.over || h.due) return []
    if (h.showing) return h.seats.filter(s => !s.folded && !h.showing!.includes(s.id)).map(s => s.id)
    return h.street === 0 ? h.seats.filter(s => !s.folded && !s.pick).map(s => s.id) : [h.seats[h.turn].id]
  }
  // Who has the deck. During a hand that's whoever dealt it. Between hands it's the last winner, and before the first hand
  // whoever sat down first. If they aren't there, it's the next person clockwise who is.
  keeper(): string | null {
    const { t } = this
    if (E.playing(t)) return t.dealer
    if (t.hand?.over && !t.hand.over.taken) return t.hand.over.dealt // the deck goes over after the pot
    const at = Math.max(0, t.players.findIndex(p => p.id === t.dealer)), around = [...t.players.slice(at), ...t.players.slice(0, at)]
    return (around.find(p => !p.away && this.online(p.id)) ?? around[0])?.id ?? null
  }
  // They also say when the next hand starts. On the practice table the bots leave that to you.
  mayStart(me: string | null) { return !!me && !E.playing(this.t) && !this.t.open && !(this.t.hand?.over && !this.t.hand.over.taken) && (this.practice || me === this.keeper()) }
  // Whoever won takes the pot. If their phone is gone, anyone can push it over to them.
  mayTake(me: string | null) {
    const o = this.t.hand?.over
    return !!o && !o.taken && !!me && (me === o.pots[0].win || !this.online(o.pots[0].win))
  }
  // They deal once at least two people have put their white in.
  mayDeal(me: string | null) {
    const { t } = this, h = t.hand
    // During a hand the same person deals every card, even after folding. If their phone is gone, anyone playing can.
    if (E.playing(t)) return !!h!.due && !!me && (me === t.dealer || (!this.online(t.dealer!) && h!.seats.some(s => s.id === me)))
    return t.in.length > 1 && !!me && t.in.includes(me) && me === this.keeper()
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
      ...E.view(this.t, me, this.online), dealer: this.keeper(), me, practice: this.practice, was: me ? null : this.before[s.data.token] ?? null,
      // Milliseconds from now, so nobody's clock has to be right.
      skipIn: Object.fromEntries(this.waitingOn().filter(p => p !== me && !this.online(p)).map(p => [p, Math.max(0, GONE - this.goneFor(p))])),
      deal: this.mayDeal(me), start: this.mayStart(me), take: this.mayTake(me),
    }))
  }
  // Chips someone has picked up but not bet yet, and cards they've lifted to look at. Everyone sees both at a
  // real table. Which cards are lifted is told by place, never what they are.
  hold(from: Socket, x: unknown) {
    const me = this.owners[from.data.token], o = me && E.options(this.t, me)
    if (!o || !o.max || !chips(x)) return
    const { has } = E.player(this.t, me)
    if (x.every((n, i) => n <= has[i])) this.tell({ held: { id: me, x } }, from)
  }
  look(from: Socket, i: unknown) {
    const me = this.owners[from.data.token]
    if (E.playing(this.t) && this.t.hand!.seats.some(s => s.id === me && !s.folded) && Array.isArray(i) && i.length < 5 && i.every(n => Number.isInteger(n) && n >= 0 && n < 4)) this.tell({ look: { id: me, i } }, from)
  }
  tell(m: Record<string, { id: string; no?: number; n?: number; [k: string]: unknown }>, from?: Socket) {
    const { no, n } = this.t.hand!, body = JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { ...v, no, n }])))
    for (const s of this.sockets) if (s !== from) s.send(body)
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
    if (!this.sockets.size) return
    const { t } = this, soon = (ms: number, f: () => void) => { this.timer = setTimeout(() => { f(); this.changed() }, ms) }
    if (!E.playing(t)) {
      // Between hands they wait for you. Once you've started the next one they put their whites in, and if one of them won,
      // it deals when yours is in too.
      const o = t.hand?.over
      if (o && !o.taken) { if (this.isBot(o.pots[0].win)) soon(o.showdown ? 9500 : 4200, () => E.take(t)); return } // time to look at the cards first
      if (!t.open) return
      const next = t.players.find(p => this.isBot(p.id) && !t.in.includes(p.id)), d = this.keeper(), all = t.players.every(p => p.away || t.in.includes(p.id))
      if (next) soon(900 + rng(700), () => { if (next.chips < 1) E.restack(t, next.id); fit(t, next.id, E.ANTE); E.ante(t, next.id) })
      else if (d && this.isBot(d) && all) soon(2200, () => E.deal(t, rng, Date.now(), d))
      return
    }
    // Long enough to see the last bet lie there before the next card comes.
    if (t.hand!.due && this.isBot(t.dealer!)) return soon(t.hand!.street ? 4600 : 2600, () => E.nextCard(t))
    const who = this.waitingOn().find(this.isBot)
    if (!who) return
    const h = t.hand!, s = h.seats.find(s => s.id === who)!
    if (h.showing) return soon(h.showing.length ? 1500 : 3200, () => E.show(t, [...h.seats.slice(h.lead), ...h.seats.slice(0, h.lead)].map(s => s.id).find(p => this.isBot(p) && this.waitingOn().includes(p)) ?? who))
    if (!h.street) return soon((h.seats.some(s => s.pick) ? 900 : 4200) + rng(1400), () => E.pick(t, who, choose(s.down))) // first let the cards land
    // Long enough for the last move to be seen first, and for the chips to be seen coming off the stack.
    const wait = 2300 + rng(1500), black = h.street > 1, move = decide(E.view(t, who, this.online), who, STYLES[+who[1]], rng), o = E.options(t, who)!
    const pays = move.k === 'raise' ? move.to - s.bet : move.k === 'call' ? o.call : 0
    // Short of small chips? Then it changes some first, as a move of its own that everyone can see.
    if (pays && !E.exact(E.player(t, who).has, pays, black)) return soon(1300, () => fit(t, who, pays, black))
    if (move.k !== 'raise') return soon(wait, () => E.act(t, who, move))
    const c = E.exact(E.player(t, who).has, pays, black)!
    this.timer = setTimeout(() => { this.tell({ held: { id: who, x: c } }); soon(1000, () => E.act(t, who, { ...move, c })) }, wait)
  }
  freshNight() {
    if (this.practice || !this.t.at || Date.now() - this.t.at < NIGHT) return
    if (!this.t.hands && !this.t.hand) return
    E.abandon(this.t)
    E.endNight(this.t, '')
    this.store()
  }
}
const chips = (x: unknown): x is E.Chips => Array.isArray(x) && x.length === 3 && x.every(n => Number.isInteger(n) && n >= 0)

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
    if (E.playing(t)) E.nextCard(t)
    else E.deal(t, rng, Date.now(), me)
  } else if (m.t === 'start') {
    if (!room.mayStart(me)) throw new E.Nope('wait')
    room.freshNight()
    E.start(t)
  } else if (m.t === 'ante') {
    E.ante(t, me)
  } else if (m.t === 'pick') {
    if (t.hand?.no !== m.no) throw new E.Nope('late')
    E.pick(t, me, m.cards)
  } else if (m.t === 'act') {
    if (t.hand?.no !== m.no || t.hand?.n !== m.n) throw new E.Nope('late')
    E.act(t, me, m.move)
  } else if (m.t === 'skip') {
    if (!room.maySkip(m.id)) throw new E.Nope('wait')
    E.skip(t, m.id)
  } else if (m.t === 'reset') {
    // Only when practising: a new table, everyone back at three hundred.
    if (!room.practice) throw new E.Nope('bad')
    room.t = practiceTable(me, t.v)
  } else if (m.t === 'take') {
    if (!room.mayTake(me)) throw new E.Nope('wait')
    E.take(t)
  } else if (m.t === 'show') E.show(t, me)
  else if (m.t === 'stack') E.restack(t, me)
  else if (m.t === 'swap') E.swap(t, me, m.k)
  else if (m.t === 'away') { if (m.on) E.out(t, me); E.player(t, me).away = !!m.on }
  else if (m.t === 'night') E.endNight(t, me)
  else if (m.t === 'remove') {
    if (m.id !== me && room.online(m.id)) throw new E.Nope('taken')
    E.leave(t, m.id)
    for (const o of [room.owners, room.before]) for (const k in o) if (o[k] === m.id) delete o[k]
  } else throw new E.Nope('bad')
  room.changed(!['show', 'stack', 'swap', 'away', 'sit', 'claim', 'remove'].includes(m.t))
}

const family = KEY ? await Room.open(`${DIR}/table.json`) : null
const practice = new Map<string, Room>()
function practiceTable(me: string, v = 0) {
  const t = E.newTable()
  E.sit(t, me, '~me')
  STYLES.forEach((_, i) => E.sit(t, `~${i}`, `~${i + 1}`))
  t.v = v
  return t
}
function practiceRoom(token: string) {
  let r = practice.get(token)
  if (!r) {
    for (const [k, v] of practice) if (!v.sockets.size && Date.now() - v.used > 3600e3) practice.delete(k)
    if (practice.size >= 40) return null
    r = new Room(null, true)
    const me = id()
    r.t = practiceTable(me)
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
const door = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>포커 한판 · Poker night</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;background:#e4e3df;color:#17181c;font:500 20px/1.5 sans-serif;text-align:center;padding:24px">
<p>가족이 보내 준 링크를 눌러서 들어와 주세요.<p>Open the link your family sent you.`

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
  return page ? new Response(page.replaceAll('OGHOST', host), { headers }) : new Response('잠깐만요, 자리를 준비하고 있어요.\nOne moment, the table is being set up.', { status: 503, headers: { 'retry-after': '20', 'content-type': 'text/plain; charset=utf-8' } })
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
        if (m.t === 'look') return room.look(s, m.i)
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
