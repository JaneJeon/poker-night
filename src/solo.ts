// Single player: the same room, the same rules and the same way of keeping it, but all of it in the page. The browser is the store, so it
// needs no server, works with the network off, and is still there after a reload. To client.ts it looks like any
// other connection.
import * as E from './engine.ts'
import { carry, choose, decide, STYLES } from './bot.ts'
import { Hub, type Line } from './hub.ts'
import { rng, Room, type Msg } from './room.ts'
import { Memory } from './store.ts'

const ID = 'solo'
const ME = 'me'
const bot = (p: string) => p[0] === '~'
class Alone extends Room {
  online() {
    return true
  }
  starts() {
    return true
  } // the next hand is always yours to start, so you can look at the cards as long as you like
  newNight() {
    return false
  }
  more(me: string, m: Msg) {
    if (m.t === 'reset') this.set(this.t.v)
    else super.more(me, m)
  }
  set(v = 0) {
    this.t = E.newTable()
    this.t.v = v
    this.owners = { [ME]: ME }
    E.sit(this.t, ME, '~me')
    STYLES.forEach((_, i) => E.sit(this.t, `~${i}`, `~${i + 1}`))
    return this
  }
}

export function open(get: () => string | null, set: (text: string) => void) {
  let spare: string | null = null // where the browser won't keep anything, it lasts as long as the page
  const store = new Memory({
    get: () => spare ?? get(),
    set(_: string, text: string) {
      set(text)
      spare = get() === text ? null : text
    }
  })
  const hub = new Hub(
    store,
    { [ID]: () => new Alone().set() },
    k => new Alone(k)
  )
  let next: ReturnType<typeof setTimeout> | undefined
  let mind: { at: string; move: E.Move } | null = null
  let picks: Record<string, ReturnType<typeof setTimeout>> = {}
  // The others do things in their own time, long enough for you to see what happened last. If things have moved on by then, nothing happens.
  const later = (ms: number, was: E.Hand, f: (t: E.Table) => void) =>
    setTimeout(() => void unlessMovedOn(was, f), ms)
  async function unlessMovedOn(was: E.Hand, f: (t: E.Table) => void) {
    const r = await hub.change(ID, r => {
      const h = r.t.hand
      if (h?.no !== was.no || h.n !== was.n || h.street !== was.street)
        return false
      try {
        f(r.t)
      } catch (e) {
        if (!(e instanceof E.Nope)) console.error(e)
        return false
      }
      r.moved()
      return true
    })
    if (r) think(r)
  }
  function think(r: Room) {
    clearTimeout(next)
    const { t } = r
    const h = t.hand
    if (!h || h.over || !hub.count(ID)) return
    if (h.due) {
      if (bot(t.dealer!))
        next = later(h.street ? (h.faceUp ? 3200 : 1900) : 1600, h, E.nextCard)
      return
    }
    const ids = r.waitingOn().filter(bot)
    const who = ids[0]
    const at = `${h.no} ${h.n}`
    // Everybody chooses at once. Each does it in its own time and waits for nobody, but first the cards have to land.
    if (!h.street) {
      for (const id of ids) {
        const k = `${h.no} ${id}`
        picks[k] ??= later(4000 + rng(3000), h, t => {
          delete picks[k]
          E.pick(t, id, choose(t.hand!.seats.find(s => s.id === id)!.down))
        })
      }
      return
    }
    if (!who) return
    // Short of small chips? Then it changes one first, as a move of its own that everyone can see. What it has decided stays decided.
    const plan = () => {
      if (mind?.at !== at)
        mind = {
          at,
          move: decide(
            E.view(t, who, () => true),
            who,
            STYLES[+who[1]],
            rng
          )
        }
      return carry(t, who, mind.move)
    }
    const { change, move } = plan()
    if (change) {
      next = later(1300, h, t => {
        E.swap(t, who, change.k, change.who)
      })
      return
    }
    const act = (t: E.Table) => {
      try {
        E.act(t, who, move)
      } catch {
        E.act(t, who, { k: E.options(t, who)!.check ? 'check' : 'fold' })
      }
    }
    const wait = 1300 + rng(1200)
    if (move.k !== 'raise') {
      next = later(wait, h, act)
      return
    }
    next = setTimeout(() => {
      hub.pass(ID, who, { held: { id: who, x: move.c, no: h.no, n: h.n } })
      next = later(750, h, act)
    }, wait)
  }
  hub.after = (_, r) => {
    if ((r.t.hand?.no ?? 0) === 0 || !r.t.hand) {
      for (const k in picks) clearTimeout(picks[k])
      picks = {}
    }
    think(r)
  }
  const line: {
    readyState: number
    onmessage: ((e: { data: string }) => void) | null
    onclose: ((e: { code: number }) => void) | null
    send(s: string): void
    close(): void
  } = {
    readyState: 1,
    onmessage: null,
    onclose: null,
    send(s) {
      void hub.hear(me, s)
    },
    close() {
      if (this.readyState > 1) return
      this.readyState = 3
      clearTimeout(next)
      for (const k in picks) clearTimeout(picks[k])
      void hub.exit(me, true)
      queueMicrotask(() => this.onclose?.({ code: 1000 }))
    }
  }
  const me: Line = {
    id: ID,
    token: ME,
    name: '1',
    send(data) {
      if (line.readyState === 1) line.onmessage?.({ data })
    },
    close() {
      line.close()
    }
  }
  setTimeout(() => void hub.enter(me))
  return line
}
