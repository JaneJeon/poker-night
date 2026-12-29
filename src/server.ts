// One process, one family table, everything in memory with a copy on disk after each change.
// People need no account: a browser gets a secret token, and the token owns a seat.
import * as E from './engine'
import { carry, choose, decide, STYLES } from './bot'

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
    E.renew(r.t)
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
    return h.street === 0 ? h.seats.filter(s => !s.folded && !s.pick).map(s => s.id) : [h.seats[h.turn].id]
  }
  // Who can be dealt in: somebody who is here and has chips. On the practice table that's you, even if your phone is asleep.
  here = (p: E.Player) => !p.away && p.chips > 0 && (this.practice || this.online(p.id))
  // Who has the deck. During a hand that's whoever dealt it. Between hands it's the last winner, and before the first hand
  // whoever sat down first. If they aren't there, it's the next person clockwise who is.
  keeper(): string | null {
    const { t } = this
    if (E.playing(t)) return t.dealer
    const at = Math.max(0, t.players.findIndex(p => p.id === t.dealer)), around = [...t.players.slice(at), ...t.players.slice(0, at)]
    return (around.find(this.here) ?? around[0])?.id ?? null
  }
  // One press starts the next hand for everybody, as long as at least two can take part. On the practice table it's always yours, so
  // you can look at the cards as long as you like.
  mayDeal(me: string | null) {
    const { t } = this, h = t.hand
    // During a hand the same person deals every card, even after folding. If their phone is gone, anyone playing can.
    if (E.playing(t)) return !!h!.due && !!me && (me === t.dealer || (!this.online(t.dealer!) && h!.seats.some(s => s.id === me)))
    return !!me && (this.practice || me === this.keeper()) && t.players.filter(this.here).length > 1
  }
  deal() {
    const { t } = this, by = this.keeper()
    if (E.playing(t)) E.nextCard(t)
    else {
      this.freshNight()
      E.deal(t, rng, Date.now(), by, t.players.filter(this.here).map(p => p.id))
      if (this.file) this.rec = { time: new Date().toISOString(), no: t.no, dealer: t.dealer, seats: t.hand!.seats.map(s => ({ id: s.id, name: E.player(t, s.id).name, chips: E.player(t, s.id).chips + E.ANTE })), moves: [] }
    }
    this.since = Date.now()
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
      deal: this.mayDeal(me),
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
    if (this.t.hand?.over) this.record()
    for (const s of this.sockets) this.send(s)
    this.store()
    if (this.practice) this.bots()
  }
  clocks: Record<string, Timer> = {}
  mind: { at: string; move: E.Move } | null = null // what the bot whose turn it is has decided, so it doesn't think again after changing a chip
  bots() {
    clearTimeout(this.timer!)
    if (!this.sockets.size) return
    const { t } = this, h = t.hand
    // If it didn't work out, nothing has changed, so there's nothing to tell anyone and nothing to try again.
    const go = (f: () => void) => { try { f() } catch (e) { if (!(e instanceof E.Nope)) console.error(e); return } this.changed() }
    const soon = (ms: number, f: () => void) => { this.timer = setTimeout(() => go(f), ms) }
    if (!h || h.over) return // the next hand is yours to start
    // Long enough to see what the last one did before the next card comes.
    if (h.due) { if (this.isBot(t.dealer!)) soon(h.street ? (h.faceUp ? 5200 : 3300) : 2300, () => E.nextCard(t)); return }
    const ids = this.waitingOn().filter(this.isBot), who = ids[0], at = `${h.no} ${h.n}`
    // Everybody chooses at once. Each bot does it in its own time and waits for nobody, but first the cards have to land.
    if (!h.street) {
      for (const id of ids) { const k = `${h.no} ${id}`; this.clocks[k] ??= setTimeout(() => { delete this.clocks[k]; go(() => E.pick(t, id, choose(h.seats.find(s => s.id === id)!.down))) }, 4000 + rng(3000)) }
      return
    }
    if (!who) return
    if (this.mind?.at !== at) this.mind = { at, move: decide(E.view(t, who, this.online), who, STYLES[+who[1]], rng) }
    // Short of small chips? Then it changes one first, as a move of its own that everyone can see.
    const { move, change } = carry(t, who, this.mind.move), o = E.options(t, who)!
    if (change) return soon(1300, () => E.swap(t, who, change.k, change.who))
    const act1 = () => { try { E.act(t, who, move) } catch { E.act(t, who, { k: o.check ? 'check' : 'fold' }) } }
    // Long enough for the last move to be seen first, and for the chips to be seen coming off the stack.
    const wait = 2000 + rng(1500)
    if (move.k !== 'raise') return soon(wait, act1)
    this.timer = setTimeout(() => { this.tell({ held: { id: who, x: move.c } }); soon(1000, act1) }, wait)
  }
  // Every hand at the family table is written down when it's over, one line each, to look at how everyone plays. Nothing in here ever
  // serves that file. It's kept in memory while the hand runs, so a restart loses that one hand.
  rec: { time: string; no: number; dealer: string | null; seats: object[]; moves: object[] } | null = null
  since = 0 // when the last card came or the last person decided
  // Does what somebody decided and notes it down, with what there was to decide about.
  decided(id: string, f: () => void, gone?: boolean) {
    const h = this.t.hand, s = h?.seats.find(s => s.id === id), had = E.player(this.t, id).chips, now = Date.now()
    const was = h && s && { street: h.street, pot: E.worth(h.pot), owed: Math.min(h.high - s.bet, had), chips: had, n: h.n }
    f()
    if (!was || !this.rec) return
    const { n, ...then } = was, did = h!.n > n ? h!.did! : null, paid = did ? E.worth(did.c) - E.worth(did.back) : 0
    this.rec.moves.push({ id, k: did?.k ?? (s!.folded ? 'fold' : 'pick'), ...(did || s!.folded ? {} : { cards: s!.pick!.map(cardName) }), ...then, paid, bet: did?.bet, left: had - paid, sec: Math.round((now - this.since) / 100) / 10, gone })
    if (did) this.since = now
  }
  record() {
    const { rec } = this, h = this.t.hand, o = h?.over
    if (!rec || h?.no !== rec.no) return
    this.rec = null
    const seats = rec.seats.map((x, i) => { const s = h.seats[i]; return { ...x, down: s.down.map(cardName), up: s.up.map(cardName), folded: s.folded } })
    const result = o && { win: o.win, gain: o.gain, pots: o.pots, back: o.back && { id: o.back.id, n: o.back.n }, showdown: o.showdown, bySuit: o.bySuit, five: Object.fromEntries(o.shown.map(id => [id, o.best[id].cards.map(cardName)])) }
    const line = JSON.stringify({ ...rec, seats, result }) + '\n' // no result: the hand was called off
    this.save = this.save.then(() => fs.promises.appendFile(`${DIR}/hands.jsonl`, line)).catch(e => console.error('could not write the hand down', e))
  }
  freshNight() {
    if (this.practice || !this.t.at || Date.now() - this.t.at < NIGHT) return
    if (!this.t.hands && !this.t.hand) return
    if (E.playing(this.t)) this.record()
    E.abandon(this.t)
    E.endNight(this.t, '')
    this.store()
  }
}
const cardName = (c: number) => '23456789TJQKA'[c >> 2] + 'chds'[c & 3]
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
    room.deal()
  } else if (m.t === 'pick') {
    if (t.hand?.no !== m.no) throw new E.Nope('late')
    room.decided(me, () => E.pick(t, me, m.cards))
  } else if (m.t === 'act') {
    if (t.hand?.no !== m.no || t.hand?.n !== m.n) throw new E.Nope('late')
    room.decided(me, () => E.act(t, me, m.move))
  } else if (m.t === 'skip') {
    if (!room.maySkip(m.id)) throw new E.Nope('wait')
    room.decided(m.id, () => E.skip(t, m.id), true)
  } else if (m.t === 'reset') {
    // Only when practising: a new table, everyone back at three hundred.
    if (!room.practice) throw new E.Nope('bad')
    for (const k in room.clocks) clearTimeout(room.clocks[k])
    room.clocks = {}; room.mind = null
    room.t = practiceTable(me, t.v)
  } else if (m.t === 'swap') E.swap(t, me, m.k, m.with)
  else if (m.t === 'lend') E.lend(t, me, m.to, m.c)
  else if (m.t === 'away') E.player(t, me).away = !!m.on // from the next hand on
  else if (m.t === 'night') E.endNight(t, me)
  else if (m.t === 'remove') {
    if (m.id !== me && room.online(m.id)) throw new E.Nope('taken')
    E.leave(t, m.id)
    for (const o of [room.owners, room.before]) for (const k in o) if (o[k] === m.id) delete o[k]
  } else throw new E.Nope('bad')
  room.changed(!['swap', 'lend', 'away', 'sit', 'claim', 'remove'].includes(m.t))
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
