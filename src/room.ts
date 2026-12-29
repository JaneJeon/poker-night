// One room at one moment: the table in it, who sits there, and who is there right now. No network, no store and no timers, so the same
// code runs on the server and, for single player, in the page. It's made from what the store holds, does one thing, and is put back.
import * as E from './engine.ts'

const NIGHT = 6 * 3600e3 // a gap this long means a new evening
// There are no time limits: at a family table people talk. The others may go on without someone only when that
// person's phone is really gone, and then it's still up to them.
const GONE = 4e3
const QUIET = 10e3 // a phone says hello every few seconds; one that has been silent this long isn't there

export const rng: E.Rng = n => {
  const limit = Math.floor(2 ** 32 / n) * n
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return box[0] % n
}
export const newId = () =>
  [...crypto.getRandomValues(new Uint8Array(9))]
    .map(b => b.toString(36).padStart(2, '0'))
    .join('')
const cardName = (c: number) => '23456789TJQKA'[c >> 2] + 'chds'[c & 3]
const someChips = (x: unknown): x is E.Chips =>
  Array.isArray(x) &&
  x.length === 3 &&
  x.every(n => Number.isInteger(n) && n >= 0)

// When each browser was last heard from. A name with a space in it is one open connection ("token connection"). A bare token is
// when the last connection of that browser went away.
export type Heard = Record<string, number>
// What the store holds: the version, the room written down, and who was heard when.
export interface Kept {
  v: number
  text: string
  heard: Heard
}
export type Msg = Record<string, any>

export class Room {
  t = E.newTable()
  owners: Record<string, string> = {} // token -> player id
  before: Record<string, string> = {} // browsers that had a seat until someone claimed it from another one
  out: string[] = [] // who has got up and left. Their place and their chips are still theirs
  got: Record<string, string> = {} // the last thing each browser asked for, so that hearing it twice doesn't do it twice
  log = false // the family's own room writes down every hand
  rec: {
    time: string
    no: number
    dealer: string | null
    seats: object[]
    moves: object[]
  } | null = null
  since = 0 // when the last card came or the last person decided
  v = 0
  heard: Heard = {}
  now = 0
  note: string | null = null // a finished hand, to be written down together with this change

  constructor(kept?: Kept, now = Date.now()) {
    if (kept) {
      Object.assign(this, JSON.parse(kept.text))
      this.v = kept.v
      this.heard = kept.heard
      E.renew(this.t)
    }
    this.now = now
  }
  text() {
    const { t, owners, before, out, got, log, rec, since } = this
    return JSON.stringify({ t, owners, before, out, got, log, rec, since })
  }

  // ---- who is there
  lines(p: string) {
    return Object.entries(this.heard).filter(
      ([k]) => this.owners[k.split(' ')[0]] === p
    )
  }
  online(p: string) {
    return (
      !this.out.includes(p) &&
      this.lines(p).some(([k, at]) => k.includes(' ') && this.now - at < QUIET)
    )
  }
  goneFor(p: string) {
    return this.online(p)
      ? -1
      : this.now - Math.max(0, ...this.lines(p).map(([, at]) => at))
  }
  who() {
    return this.t.players.map(p => +this.online(p.id)).join('')
  } // changes when somebody comes or goes
  waitingOn() {
    const h = this.t.hand
    if (!h || h.over || h.due) return []
    return h.street === 0
      ? h.seats.filter(s => !s.folded && !s.pick).map(s => s.id)
      : [h.seats[h.turn].id]
  }
  // Who can be dealt in: somebody who is here and has chips.
  here(p: E.Player) {
    return !p.away && p.chips > 0 && this.online(p.id)
  }
  // Who has the deck. During a hand that's whoever dealt it. Between hands it's the last winner, and before the first hand
  // whoever sat down first. If they aren't there, it's the next person clockwise who is.
  keeper(): string | null {
    const { t } = this
    if (E.playing(t)) return t.dealer
    const at = Math.max(
      0,
      t.players.findIndex(p => p.id === t.dealer)
    )
    const around = [...t.players.slice(at), ...t.players.slice(0, at)]
    return (around.find(p => this.here(p)) ?? around[0])?.id ?? null
  }
  starts(me: string) {
    return me === this.keeper()
  }
  // One press starts the next hand for everybody, as long as at least two can take part.
  mayDeal(me: string | null) {
    const { t } = this
    const h = t.hand
    // During a hand the same person deals every card, even after folding. If their phone is gone, anyone playing can.
    if (E.playing(t))
      return (
        !!h!.due &&
        !!me &&
        (me === t.dealer ||
          (!this.online(t.dealer!) && h!.seats.some(s => s.id === me)))
      )
    return (
      !!me && this.starts(me) && t.players.filter(p => this.here(p)).length > 1
    )
  }
  maySkip(p: string) {
    return this.waitingOn().includes(p) && this.goneFor(p) > GONE
  }
  deal() {
    const { t } = this
    const by = this.keeper()
    if (E.playing(t)) E.nextCard(t)
    else {
      this.newNight()
      E.deal(
        t,
        rng,
        this.now,
        by,
        t.players.filter(p => this.here(p)).map(p => p.id)
      )
      if (this.log)
        this.rec = {
          time: new Date(this.now).toISOString(),
          no: t.no,
          dealer: t.dealer,
          seats: t.hand!.seats.map(s => ({
            id: s.id,
            name: E.player(t, s.id).name,
            chips: E.player(t, s.id).chips + E.ANTE
          })),
          moves: []
        }
    }
    this.since = this.now
  }

  // ---- what one person may see
  view(token: string) {
    const me = this.owners[token] ?? null
    const v = E.view(this.t, me, p => this.online(p))
    return {
      ...v,
      players: v.players.map(p => ({ ...p, out: this.out.includes(p.id) })),
      dealer: this.keeper(),
      me,
      was: me ? null : (this.before[token] ?? null),
      got: this.got[token] ?? null,
      // Milliseconds from now, so nobody's clock has to be right.
      skipIn: Object.fromEntries(
        this.waitingOn()
          .filter(p => p !== me && !this.online(p))
          .map(p => [p, Math.max(0, GONE - this.goneFor(p))])
      ),
      deal: this.mayDeal(me),
      needed: !!me && E.needed(this.t, me)
    }
  }
  // Chips someone has picked up but not bet yet, and cards they've lifted to look at. Everyone sees both at a real table. Which cards
  // are lifted is told by place, never what they are. Neither changes the room, so they're only passed on.
  glance(token: string, m: Msg): Msg | null {
    const me = this.owners[token]
    const h = this.t.hand
    if (!me || !h) return null
    const { no, n } = h
    if (m.t === 'hold')
      return E.options(this.t, me)?.max &&
        someChips(m.x) &&
        m.x.every((n, i) => n <= E.player(this.t, me).has[i])
        ? { held: { id: me, x: m.x, no, n } }
        : null
    return E.playing(this.t) &&
      h.seats.some(s => s.id === me && !s.folded) &&
      Array.isArray(m.i) &&
      m.i.length < 5 &&
      m.i.every((n: any) => Number.isInteger(n) && n >= 0 && n < 4)
      ? { look: { id: me, i: m.i, no, n } }
      : null
  }

  // ---- what people do. Each says whether anything changed
  // Somebody opens the link, or their browser finds its way back. If they had left, they're back in their place.
  enter(token: string) {
    const me = this.owners[token]
    const late = this.newNight()
    if (!me || !this.out.includes(me)) return late
    this.out = this.out.filter(p => p !== me)
    this.say('back', me)
    return true
  }
  say(k: string, who: string) {
    this.t.news = { n: (this.t.news?.n ?? 0) + 1, k, who }
  }
  take(token: string, m: Msg) {
    const { t } = this
    const me = this.owners[token]
    const seated = me && t.players.some(p => p.id === me)
    if (m.i && this.got[token] === m.i) return false // heard the first time
    const late = (is: unknown, was: unknown) => {
      if (was !== undefined && was !== is) throw new E.Nope('late')
    } // it was meant for a table that has moved on
    if (m.t === 'sit' && !seated) {
      const name = String(m.name ?? '')
        .replace(/[\p{C}\s]+/gu, ' ')
        .replace(/^[~ ]+/, '')
        .slice(0, 14)
        .trim()
      if (!name) throw new E.Nope('name')
      if (t.players.some(p => p.name === name)) throw new E.Nope('taken')
      const p = newId()
      E.sit(t, p, name)
      this.owners[token] = p
    } else if (m.t === 'claim' && !seated) {
      // "That's me", from a new phone or browser. Only for a seat nobody is using right now, except that
      // a browser that had the seat before can always have it back.
      const p = t.players.find(p => p.id === m.id)
      if (!p || (this.online(p.id) && this.before[token] !== p.id))
        throw new E.Nope('taken')
      for (const k in this.owners)
        if (this.owners[k] === p.id) {
          delete this.owners[k]
          this.before[k] = p.id
        }
      this.owners[token] = p.id
      delete this.before[token]
      this.say('back', p.id)
    } else if (!seated) throw new E.Nope('seat')
    else if (m.t === 'deal') {
      late(t.v, m.v)
      if (!this.mayDeal(me)) throw new E.Nope('wait')
      this.deal()
    } else if (m.t === 'pick') {
      late(t.hand?.no, m.no ?? null)
      this.decided(me, () => E.pick(t, me, m.cards))
    } else if (m.t === 'act') {
      late(t.hand?.no, m.no ?? null)
      late(t.hand?.n, m.n ?? null)
      this.decided(me, () => E.act(t, me, m.move))
    } else if (m.t === 'skip') {
      late(t.hand?.no, m.no)
      late(t.hand?.n, m.n)
      if (!this.maySkip(m.id)) throw new E.Nope('wait')
      this.decided(m.id, () => E.skip(t, m.id), true)
    } else if (m.t === 'swap') E.swap(t, me, m.k, m.with)
    else if (m.t === 'lend') E.lend(t, me, m.to, m.c)
    else if (m.t === 'away')
      E.player(t, me).away = !!m.on // from the next hand on
    else if (m.t === 'night') E.endNight(t, me)
    else if (m.t === 'leave') {
      // They get up. Nobody has to wait for somebody who has gone home, so if they're still needed in this hand, they lay down their cards.
      if (E.needed(t, me)) {
        this.decided(me, () => E.quit(t, me))
        t.v++ // whoever was about to deal pressed for a table that looked different
      }
      this.say('left', me)
    } else if (m.t === 'notme') {
      // The wrong person took this place, or the name came out wrong. If they've played with these chips the place waits for whoever it
      // belongs to. If not, it's as if nobody had sat down.
      const p = E.player(t, me)
      if (
        p.chips === E.STACK &&
        !p.lent &&
        !(E.playing(t) && t.hand!.seats.some(s => s.id === me))
      )
        E.leave(t, me)
      delete this.owners[token]
    } else if (m.t === 'remove') {
      if (m.id !== me && this.online(m.id)) throw new E.Nope('taken')
      E.leave(t, m.id)
      for (const o of [this.owners, this.before])
        for (const k in o) if (o[k] === m.id) delete o[k]
    } else this.more(me, m)
    const mine = this.owners[token]
    this.out = this.out.filter(
      p => p !== mine && t.players.some(q => q.id === p)
    ) // whoever does something is there
    if (m.t === 'leave') this.out.push(me)
    if (m.i) this.got[token] = String(m.i).slice(0, 40)
    for (const k in this.got)
      if (!this.owners[k] && k !== token) delete this.got[k]
    this.moved(
      ![
        'swap',
        'lend',
        'away',
        'sit',
        'claim',
        'leave',
        'notme',
        'remove'
      ].includes(m.t)
    )
    return true
  }
  // What only single player can do.
  more(_me: string, _m: Msg) {
    throw new E.Nope('bad')
  }
  moved(on = true) {
    if (on) this.t.v++
    if (this.t.hand?.over) this.record()
  }
  // Six hours after the last hand, whoever looks first finds a new evening: the scores are written down and everyone starts afresh.
  newNight() {
    const { t } = this
    if (!t.at || this.now - t.at < NIGHT || (!t.hands && !t.hand)) return false
    if (E.playing(t)) this.record()
    E.abandon(t)
    E.endNight(t, '')
    return true
  }

  // ---- every hand at the family table is written down when it's over, one line each, to look at how everyone plays. Nothing ever
  // serves those lines.
  // Does what somebody decided and notes it down, with what there was to decide about.
  decided(id: string, f: () => void, gone?: boolean) {
    const h = this.t.hand
    const s = h?.seats.find(s => s.id === id)
    const had = E.player(this.t, id).chips
    const was = h &&
      s && {
        street: h.street,
        pot: E.worth(h.pot),
        owed: Math.min(h.high - s.bet, had),
        chips: had,
        n: h.n
      }
    f()
    if (!was || !this.rec) return
    const { n, ...then } = was
    const did = h.n > n ? h.did! : null
    const paid = did ? E.worth(did.c) - E.worth(did.back) : 0
    this.rec.moves.push({
      id,
      k: did?.k ?? (s.folded ? 'fold' : 'pick'),
      ...(did || s.folded ? {} : { cards: s.pick!.map(cardName) }),
      ...then,
      paid,
      bet: did?.bet,
      left: had - paid,
      sec: Math.round((this.now - this.since) / 100) / 10,
      gone
    })
    if (did) this.since = this.now
  }
  record() {
    const { rec } = this
    const h = this.t.hand
    const o = h?.over
    if (!rec || h?.no !== rec.no) return
    this.rec = null
    const seats = rec.seats.map((x, i) => {
      const s = h.seats[i]
      return {
        ...x,
        down: s.down.map(cardName),
        up: s.up.map(cardName),
        folded: s.folded
      }
    })
    const result = o && {
      win: o.win,
      gain: o.gain,
      pots: o.pots,
      back: o.back && { id: o.back.id, n: o.back.n },
      showdown: o.showdown,
      bySuit: o.bySuit,
      five: Object.fromEntries(
        o.shown.map(id => [id, o.best[id].cards.map(cardName)])
      )
    }
    this.note = JSON.stringify({ ...rec, seats, result }) // no result: the hand was called off
  }
}
