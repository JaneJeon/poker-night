// Joins the people who are connected to the rooms in the store. It remembers nothing that matters: every act looks at the room as it is
// right now, changes it, and puts it back only if nobody else was quicker. So it doesn't matter how many servers there are, which one
// somebody is connected to, or whether one of them stops in the middle of a hand.
import { Nope } from './engine.ts'
import { Room, type Kept, type Msg } from './room.ts'
import type { News, Store } from './store.ts'

export const GONE_ROOM = 4404
export const RESTART = 1012
export const TROUBLE = 1013 // why a connection is closed: there's no such room, this server is going away, or something is broken
export interface Line {
  id: string
  token: string
  name: string // which room, whose browser, and which of its connections
  send(text: string): void
  close(code: number, why: string): void
  told?: string
  v?: number
  turn?: Promise<unknown> // what it was told last, and what it's still waiting for
}

export class Hub {
  private rooms = new Map<string, { lines: Set<Line>; room: Room | null }>()
  readonly store: Store
  private build: (k: Kept) => Room
  private forever: Record<string, () => Room> // rooms that are simply made if they aren't there
  after: (id: string, r: Room) => void = () => {} // single player: now the others can think
  constructor(
    store: Store,
    forever: Record<string, () => Room> = {},
    build = (k: Kept) => new Room(k)
  ) {
    this.store = store
    this.forever = forever
    this.build = build
    store.listen((id, m) => {
      this.heard(id, m).catch(e => console.error('news', e))
    })
  }
  async look(id: string): Promise<Room | null> {
    let kept = await this.store.load(id)
    if (!kept && this.forever[id]) {
      await this.store.save(id, 0, this.forever[id]().text())
      kept = await this.store.load(id)
    }
    return kept && this.build(kept)
  }
  // Changes a room. `f` says whether it changed anything. If somebody else was quicker, it's done again with how things are now.
  async change(id: string, f: (r: Room) => boolean): Promise<Room | null> {
    for (let i = 0; i < 100; i++) {
      const r = await this.look(id)
      if (!r || !f(r)) return r
      if (await this.store.save(id, r.v, r.text(), r.note)) {
        r.v++
        this.tell(id, r)
        return r
      }
      if (i > 2) await new Promise(go => setTimeout(go, Math.random() * 25))
    }
    throw new Error('too busy')
  }
  // Everyone connected here gets what they may see, if it's news to them.
  private tell(id: string, r: Room, again?: Line) {
    const here = this.rooms.get(id)
    const now = `${r.v} ${r.who()}`
    if (!here) return
    if (!here.room || r.v >= here.room.v) here.room = r
    for (const l of here.lines)
      if (l === again || (l.told !== now && (l.v ?? 0) <= r.v)) {
        l.told = now
        l.v = r.v
        l.send(JSON.stringify(r.view(l.token)))
      }
  }
  private async heard(id: string, m: News) {
    const here = this.rooms.get(id)
    if (!here) return
    if (m.say) {
      const s = JSON.stringify(m.say)
      for (const l of here.lines)
        if (here.room?.owners[l.token] !== m.from) l.send(s)
      return
    }
    if (m.v && (here.room?.v ?? 0) >= m.v) return
    const r = await this.look(id)
    if (r) this.tell(id, r)
  }
  pass(id: string, from: string, say: object) {
    this.store.shout(id, { say, from })
  }

  // What one connection says is done in the order it was said.
  private then(l: Line, f: () => Promise<unknown>) {
    return (l.turn = (l.turn ?? Promise.resolve())
      .then(f)
      .catch((e: unknown) => {
        console.error('line', e instanceof Error ? e.message : e)
        this.drop(l)
        l.close(TROUBLE, 'trouble')
      }))
  }
  private drop(l: Line) {
    const here = this.rooms.get(l.id)
    here?.lines.delete(l)
    if (here && !here.lines.size) this.rooms.delete(l.id)
  }
  count(id: string) {
    return this.rooms.get(id)?.lines.size ?? 0
  }
  enter(l: Line) {
    const here = this.rooms.get(l.id) ?? { lines: new Set(), room: null }
    this.rooms.set(l.id, here)
    here.lines.add(l)
    return this.then(l, async () => {
      if (
        !(await this.look(l.id)) ||
        !(await this.store.hear(l.id, `${l.token} ${l.name}`))
      ) {
        this.drop(l)
        return l.close(GONE_ROOM, 'no such room')
      }
      const r = (await this.change(l.id, r => r.enter(l.token)))!
      this.tell(l.id, r, l)
      this.store.shout(l.id, {})
      this.after(l.id, r)
    })
  }
  hear(l: Line, raw: string) {
    return this.then(l, async () => {
      let m: Msg
      try {
        m = JSON.parse(raw) as Msg
      } catch {
        return
      }
      if (m?.t === 'hi') {
        // Every few seconds each phone says hello. That's how the others know it's there, and how it finds out about anything it missed.
        const now = await this.store.hear(l.id, `${l.token} ${l.name}`)
        const here = this.rooms.get(l.id)
        l.send('{"hi":1}')
        if (now && here?.room?.v === now.v) {
          here.room.heard = now.heard
          here.room.now = Date.now()
          return this.tell(l.id, here.room)
        }
        const r = await this.look(l.id)
        return r ? this.tell(l.id, r) : l.close(GONE_ROOM, 'no such room')
      }
      if (m?.t === 'hold' || m?.t === 'look') {
        const r = await this.look(l.id)
        const say = r?.glance(l.token, m)
        return say && this.pass(l.id, r!.owners[l.token], say)
      }
      try {
        let did = false
        const r = await this.change(l.id, r => (did = r.take(l.token, m ?? {})))
        if (!r) return l.close(GONE_ROOM, 'no such room')
        if (!did) this.tell(l.id, r, l) // heard twice: it still wants an answer
        this.after(l.id, r)
      } catch (e) {
        if (!(e instanceof Nope)) throw e
        l.send(JSON.stringify({ no: e.message }))
        const r = await this.look(l.id)
        if (r) this.tell(l.id, r, l)
      }
    })
  }
  // `quiet`: the server is going, not the person. The others needn't know, because they'll be back in a moment.
  exit(l: Line, quiet = false) {
    this.drop(l)
    return quiet
      ? l.turn
      : this.then(l, async () => {
          await this.store.hear(l.id, `${l.token} ${l.name}`, true)
          this.store.shout(l.id, {})
        })
  }
  // This server stops. Everyone is sent away with a word that says "come straight back", and what was being done is finished.
  async stop() {
    const all = [...this.rooms.values()].flatMap(h => [...h.lines])
    for (const l of all) l.close(RESTART, 'restart')
    await Promise.allSettled(all.flatMap(l => l.turn ?? []))
  }
}
