// Joins the people who are connected to the rooms in the store. It remembers nothing that matters: every act looks at the room as it is
// right now, changes it, and puts it back only if nobody else was quicker. So it doesn't matter how many servers there are, which one
// somebody is connected to, or whether one of them stops in the middle of a hand.
import { goToNextRoom, sealIfAbandoned, type Links } from './ending.ts'
import { Nope } from './engine.ts'
import { exchangeAccepted } from './exchange-receipt.ts'
import { Room, type Message, type StoredRoom } from './room.ts'
import type { News, Store } from './store.ts'

// Why a connection is closed.
export const NO_SUCH_ROOM = 4404
export const RESTARTING = 1012
export const TROUBLE = 1013

const GIVE_UP_AFTER = 100 // times that somebody else was quicker

export interface Connection {
  room: string // its name in the store
  key?: string // its link
  token: string // whose browser
  name: string // which of its connections
  send(text: string): void
  pendingExchange?: { message: Message; answered: boolean }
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
  links?: Links // where rooms have links, people can play on in the next one
}

export class Hub {
  private open = new Map<string, OpenRoom>()
  private store: Store
  private permanent: Record<string, () => Room>
  private build: (stored: StoredRoom) => Room
  private links?: Links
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

  async make(id: string) {
    await this.store.save(id, 0, new Room().text())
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

  private tell(connection: Connection, room: Room, acknowledged?: string) {
    if ((connection.version ?? 0) > room.v) return
    connection.told = `${room.v} ${room.presence()}`
    connection.version = room.v
    const pending = connection.pendingExchange
    if (
      pending &&
      exchangeAccepted(room.t, room.playerOf[connection.token], pending.message)
    )
      acknowledged ??= pending.message.i
    if (pending && acknowledged && acknowledged === pending.message.i)
      pending.answered = true
    const view = room.view(connection.token)
    connection.send(
      JSON.stringify(acknowledged ? { ...view, got: acknowledged } : view)
    )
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
      await sealIfAbandoned(this, id) // before the newcomer counts as being here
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
        if (message.t === 'again' && this.links) {
          const go = await goToNextRoom(this, this.links, connection)
          return connection.send(JSON.stringify({ go }))
        }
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
    // Keep the legacy acknowledgement in storage separate from the new quoted exchange. Only the raw sender needs its receipt in `got`.
    const legacy = message.t === 'exchange' ? connection : null
    const pending = legacy ? { message, answered: false } : null
    try {
      let changed = false
      const room = await this.change(connection.room, room => {
        changed = room.take(connection.token, message)
        if (changed && legacy && pending) legacy.pendingExchange = pending
        return changed
      })
      if (!room) return connection.close(NO_SUCH_ROOM, 'no such room')
      if (!changed || (pending && !pending.answered)) {
        // Another connection may already have sent a newer table. Echo the acknowledged request, never old chips.
        const latest = this.open.get(connection.room)?.latest
        this.tell(
          connection,
          latest && latest.v > room.v ? latest : room,
          message.i
        )
      }
      if (changed) this.afterChange(room)
    } catch (error) {
      // If the competing save already acknowledged this exact exchange, a later stale retry cannot undo that answer.
      if (
        !pending?.answered ||
        !(error instanceof Nope) ||
        error.message !== 'late'
      )
        throw error
    } finally {
      if (legacy) delete legacy.pendingExchange
    }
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
