// Joins the people who are connected to the rooms in the store. It remembers nothing that matters: every act looks at the room as it is
// right now, changes it, and puts it back only if nobody else was quicker. So it doesn't matter how many servers there are, which one
// somebody is connected to, or whether one of them stops in the middle of a hand.
import { Nope } from './engine.ts'
import { Room, type Message, type StoredRoom } from './room.ts'
import type { News, Store } from './store.ts'

// Why a connection is closed.
export const NO_SUCH_ROOM = 4404
export const RESTARTING = 1012
export const TROUBLE = 1013

const GIVE_UP_AFTER = 100 // times that somebody else was quicker

export interface Connection {
  room: string
  token: string // whose browser
  name: string // which of its connections
  send(text: string): void
  close(code: number, why: string): void
  told?: string // the version and the presence it was told last
  version?: number
  doing?: Promise<unknown> // what it has asked for and is not done yet
}

interface OpenRoom {
  connections: Set<Connection>
  latest: Room | null
}

interface Options {
  permanent?: Record<string, () => Room> // rooms that are made if they aren't there
  build?: (stored: StoredRoom) => Room
  links?: { newKey(): string; idOf(key: string): string } // how a new room gets its link, and its name in the store
}

export class Hub {
  private open = new Map<string, OpenRoom>()
  private store: Store
  private permanent: Record<string, () => Room>
  private build: (stored: StoredRoom) => Room
  private links: Options['links']
  afterChange: (room: Room) => void = () => {} // in single player, the others can think now

  constructor(
    store: Store,
    { permanent = {}, build = stored => new Room(stored), links }: Options = {}
  ) {
    this.store = store
    this.permanent = permanent
    this.build = build
    this.links = links
    store.listen((id, news) => {
      this.onNews(id, news).catch(e => console.error('news', e))
    })
  }

  // ---- rooms

  async look(id: string): Promise<Room | null> {
    const stored = await this.store.load(id)
    if (stored) return this.build(stored)
    if (!this.permanent[id]) return null
    await this.store.save(id, 0, this.permanent[id]().text())
    return this.build((await this.store.load(id))!)
  }

  // `edit` says whether it changed anything. If somebody else was quicker, it's done again with how things are now.
  async change(
    id: string,
    edit: (room: Room) => boolean
  ): Promise<Room | null> {
    for (let attempt = 0; attempt < GIVE_UP_AFTER; attempt++) {
      const room = await this.look(id)
      if (!room || !edit(room)) return room
      if (await this.store.save(id, room.v, room.text())) {
        room.v++
        this.tellAll(id, room)
        return room
      }
      if (attempt > 2)
        await new Promise(done => setTimeout(done, Math.random() * 25))
    }
    throw new Error('too busy')
  }

  // ---- telling people

  private tell(connection: Connection, room: Room) {
    connection.told = `${room.v} ${room.presence()}`
    connection.version = room.v
    connection.send(JSON.stringify(room.view(connection.token)))
  }

  // Everyone connected here gets what they may see, if it's news to them.
  private tellAll(id: string, room: Room) {
    const here = this.open.get(id)
    if (!here) return
    if (!here.latest || room.v >= here.latest.v) here.latest = room
    const state = `${room.v} ${room.presence()}`
    for (const connection of here.connections) {
      const isOld = (connection.version ?? 0) > room.v
      if (connection.told !== state && !isOld) this.tell(connection, room)
    }
  }

  private async onNews(id: string, news: News) {
    const here = this.open.get(id)
    if (!here) return
    if (news.say) {
      const text = JSON.stringify(news.say)
      const others = [...here.connections].filter(
        c => here.latest?.playerOf[c.token] !== news.from
      )
      return others.forEach(c => c.send(text))
    }
    if (news.v && here.latest && here.latest.v >= news.v) return
    const room = await this.look(id)
    if (room) this.tellAll(id, room)
  }

  pass(id: string, from: string, say: object) {
    this.store.shout(id, { say, from })
  }

  // ---- one connection

  // What one connection asks for is done in the order it was asked.
  private inTurn(connection: Connection, work: () => Promise<unknown>) {
    const before = connection.doing ?? Promise.resolve()
    connection.doing = before.then(work).catch(e => {
      console.error('connection', e?.message ?? e)
      this.drop(connection)
      connection.close(TROUBLE, 'trouble')
    })
    return connection.doing
  }

  private drop(connection: Connection) {
    const here = this.open.get(connection.room)
    here?.connections.delete(connection)
    if (here && !here.connections.size) this.open.delete(connection.room)
  }

  private hearFrom(c: Connection, ending = false) {
    return this.store.hear(c.room, `${c.token} ${c.name}`, ending)
  }

  count(id: string) {
    return this.open.get(id)?.connections.size ?? 0
  }

  enter(connection: Connection) {
    const id = connection.room
    const here = this.open.get(id) ?? { connections: new Set(), latest: null }
    this.open.set(id, here)
    here.connections.add(connection)
    return this.inTurn(connection, async () => {
      await this.sealIfAbandoned(id) // before the newcomer counts as being here
      const isHeard = (await this.look(id)) && (await this.hearFrom(connection))
      const room = isHeard && (await this.look(id))
      if (!room) {
        this.drop(connection)
        return connection.close(NO_SUCH_ROOM, 'no such room')
      }
      this.tellAll(id, room)
      this.store.shout(id, {})
      this.afterChange(room)
    })
  }

  receive(connection: Connection, raw: string) {
    return this.inTurn(connection, async () => {
      let message: Message
      try {
        message = JSON.parse(raw) ?? {}
      } catch {
        return
      }
      if (message.t === 'hi') return this.onHello(connection)
      if (message.t === 'hold' || message.t === 'look')
        return this.onGlance(connection, message)
      try {
        if (message.t === 'again') return await this.playAgain(connection)
        await this.onAct(connection, message)
      } catch (e) {
        if (!(e instanceof Nope)) throw e
        connection.send(JSON.stringify({ no: e.message }))
        const room = await this.look(connection.room)
        if (room) this.tell(connection, room)
      }
    })
  }

  // Every few seconds each browser says hello. That's how the others know it's there, and how it finds out about anything it missed.
  private async onHello(connection: Connection) {
    const id = connection.room
    const now = await this.hearFrom(connection)
    connection.send('{"hi":1}')
    const latest = this.open.get(id)?.latest
    if (now && latest?.v === now.v) {
      latest.heard = now.heard
      latest.now = Date.now()
      return this.tellAll(id, latest)
    }
    const room = await this.look(id)
    if (!room) return connection.close(NO_SUCH_ROOM, 'no such room')
    this.tellAll(id, room)
  }

  private async onGlance(connection: Connection, message: Message) {
    const room = await this.look(connection.room)
    const seen = room?.glance(connection.token, message)
    if (seen) this.pass(connection.room, room!.playerOf[connection.token], seen)
  }

  private async onAct(connection: Connection, message: Message) {
    let changed = false
    const room = await this.change(connection.room, room => {
      changed = room.take(connection.token, message)
      return changed
    })
    if (!room) return connection.close(NO_SUCH_ROOM, 'no such room')
    if (!changed) this.tell(connection, room) // it was heard twice, and still wants an answer
    this.afterChange(room)
  }

  // ---- the end of a room, and the next one

  private async sealIfAbandoned(id: string) {
    const room = await this.look(id)
    if (!room?.isAbandoned()) return
    await this.change(id, room => {
      if (!room.isAbandoned()) return false
      room.seal()
      return true
    })
  }

  // The first one to say "play again" decides which room comes next, and everybody after them gets the same one. If that is over too by
  // now, it's the one after it. Whoever had a place here gets one there.
  private async playAgain(connection: Connection) {
    const start = await this.look(connection.room)
    if (!this.links || !start?.sealed) throw new Nope('wait')
    let id = connection.room
    let key = ''
    let room: Room | null = start
    while (room?.isOver()) {
      await this.sealIfAbandoned(id)
      key = await this.keyAfter(id)
      id = this.links.idOf(key)
      room = await this.look(id)
    }
    if (!room) await this.store.save(id, 0, new Room().text())
    const name = start.nameOf(connection.token)
    if (name)
      await this.change(id, room => room.welcome(connection.token, name))
    connection.send(JSON.stringify({ go: key }))
  }

  private async keyAfter(id: string) {
    const fresh = this.links!.newKey()
    const room = await this.change(id, room => {
      if (room.next) return false
      room.next = fresh
      return true
    })
    return room!.next
  }

  // ---- going

  exit(connection: Connection) {
    this.drop(connection)
    return this.inTurn(connection, async () => {
      await this.hearFrom(connection, true)
      this.store.shout(connection.room, {})
    })
  }

  // The server is going, not the people. The others needn't know, because everybody will be back in a moment.
  async stop() {
    const all = [...this.open.values()].flatMap(here => [...here.connections])
    for (const connection of all) {
      this.drop(connection)
      connection.close(RESTARTING, 'restarting')
    }
    await Promise.allSettled(all.flatMap(connection => connection.doing ?? []))
  }
}
