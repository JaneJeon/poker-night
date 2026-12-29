// Single player: the same room, the same rules and the same way of keeping it, but all of it in the page. The browser is the store, so it
// needs no server, works with the network off, and is still there after a reload. To client.ts it looks
// like a WebSocket.
import * as E from './engine.ts'
import { carry, choose, decide, STYLES } from './bot.ts'
import { Hub, type Connection } from './hub.ts'
import { randomBelow, Room } from './room.ts'
import { Memory } from './store.ts'
import { chooseStacks, sourceFor } from './stack-layout.ts'
import { newsMoment } from './glimpse.ts'

const ID = 'solo'
const ME = 'me'
const isBot = (player: string) => player.startsWith('~')
const styleOf = (bot: string) => STYLES[Number(bot[1])]

class SoloRoom extends Room {
  online() {
    return true
  }

  // The next hand is always yours to start, so you can look at the cards as long as you like.
  mayStart() {
    return true
  }

  isAbandoned() {
    return false
  }

  startOver() {
    const { v, exchanges } = this.t
    this.t = { ...E.newTable(), v: v + 1, exchanges }
    this.playerOf = { [ME]: ME }
    E.sit(this.t, ME, '~me')
    STYLES.forEach((_, i) => E.sit(this.t, `~${i}`, `~${i + 1}`))
  }
}

function newRoom() {
  const room = new SoloRoom()
  room.startOver()
  return room
}

// The others do things in their own time, long enough for you to see what happened last.
class Bots {
  private hub: Hub
  private next?: ReturnType<typeof setTimeout>
  private choosing = new Map<string, ReturnType<typeof setTimeout>>() // by hand and bot
  private decided: { when: string; move: E.Move } | null = null

  constructor(hub: Hub) {
    this.hub = hub
  }

  stop() {
    clearTimeout(this.next)
    for (const timer of this.choosing.values()) clearTimeout(timer)
    this.choosing.clear()
  }

  think(room: Room) {
    clearTimeout(this.next)
    const hand = room.t.hand
    if (!hand) this.stop()
    if (!hand || hand.over || !this.hub.count(ID)) return
    if (hand.due) return this.dealNext(room.t.dealer!, hand)
    const bots = room.waitingFor().filter(isBot)
    if (hand.street === 0) return bots.forEach(bot => this.chooseTwo(bot, hand))
    if (bots.length) this.bet(room, bots[0], hand)
  }

  // If things have moved on by then, nothing happens.
  private after(ms: number, before: E.Hand, act: (t: E.Table) => void) {
    const actNow = async () => {
      const room = await this.hub.change(ID, room => {
        const hand = room.t.hand
        const sameMoment =
          hand?.no === before.no &&
          hand.n === before.n &&
          hand.street === before.street
        if (!sameMoment) return false
        act(room.t)
        room.t.v++
        return true
      })
      if (room) this.think(room)
    }
    return setTimeout(() => void actNow(), ms)
  }

  private dealNext(dealer: string, hand: E.Hand) {
    if (!isBot(dealer)) return
    const firstCard = hand.street === 0
    const timeToLook = firstCard ? 1600 : hand.faceUp ? 3200 : 1900
    this.next = this.after(timeToLook, hand, E.nextCard)
  }

  // Everybody chooses at once and waits for nobody, but first the cards have to land.
  private chooseTwo(bot: string, hand: E.Hand) {
    const name = `${hand.no} ${bot}`
    if (this.choosing.has(name)) return
    const timer = this.after(4000 + randomBelow(3000), hand, t => {
      this.choosing.delete(name)
      const seat = t.hand!.seats.find(s => s.id === bot)!
      E.pick(t, bot, choose(seat.down))
    })
    this.choosing.set(name, timer)
  }

  private bet(room: Room, bot: string, hand: E.Hand) {
    const { t } = room
    const { change, move } = carry(t, bot, this.decisionOf(t, bot, hand))
    // Short of small chips? Then it changes one first, as a move of its own that everyone can see.
    if (change) {
      this.next = this.after(1300, hand, t =>
        E.swap(t, bot, change.k, change.who)
      )
      return
    }
    const act = (t: E.Table) => E.act(t, bot, move)
    const wait = 1300 + randomBelow(1200)
    if (move.k !== 'raise') {
      this.next = this.after(wait, hand, act)
      return
    }
    this.next = setTimeout(() => {
      const chips = move.c!
      const layout = E.columnsOf(t, bot)
      const source = chooseStacks(layout, chips)
      if (source)
        this.hub.pass(ID, bot, {
          held: {
            id: bot,
            x: chips,
            no: hand.no,
            n: hand.n,
            source,
            from: sourceFor(layout, source).from,
            generation: room.stackGeneration,
            atNews: newsMoment(t)
          }
        })
      this.next = this.after(750, hand, act)
    }, wait)
  }

  // What it has decided stays decided, also after changing a chip for it.
  private decisionOf(t: E.Table, bot: string, hand: E.Hand) {
    const when = `${hand.no} ${hand.n}`
    if (this.decided?.when !== when) {
      const sees = E.view(t, bot, () => true)
      this.decided = {
        when,
        move: decide(sees, bot, styleOf(bot), randomBelow)
      }
    }
    return this.decided.move
  }
}

interface Socket {
  readyState: number
  onmessage: ((e: { data: string }) => void) | null
  onclose: ((e: { code: number }) => void) | null
  send(text: string): void
  close(): void
}

// `read` and `write` are the browser's storage.
export function open(
  read: () => string | null,
  write: (text: string) => void
): Socket {
  let onlyHere: string | null = null // where the browser won't keep anything, it lasts as long as the page
  const shelf = {
    get: () => onlyHere ?? read(),
    set(_: string, text: string) {
      write(text)
      onlyHere = read() === text ? null : text
    }
  }
  const hub = new Hub(new Memory(shelf), {
    permanent: { [ID]: newRoom },
    build: stored => new SoloRoom(stored)
  })
  const bots = new Bots(hub)
  hub.afterChange = room => bots.think(room)

  const socket: Socket = {
    readyState: WebSocket.OPEN,
    onmessage: null,
    onclose: null,
    send(text) {
      void hub.receive(me, text)
    },
    close() {
      if (socket.readyState === WebSocket.CLOSED) return
      socket.readyState = WebSocket.CLOSED
      bots.stop()
      void hub.exit(me)
      queueMicrotask(() => socket.onclose?.({ code: 1000 }))
    }
  }
  const me: Connection = {
    room: ID,
    token: ME,
    name: 'page',
    send(data) {
      if (socket.readyState === WebSocket.OPEN) socket.onmessage?.({ data })
    },
    close: () => socket.close()
  }
  setTimeout(() => void hub.enter(me))
  return socket
}
