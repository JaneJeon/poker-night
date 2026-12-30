// One room at one moment. It is made from what the store holds, changed, and put back.
// It knows nothing of networks, stores or timers, so the server and single player run the same code.
import * as E from './engine.ts'
import {
  presenceSignature,
  freeSeat,
  returnSeat,
  checkReturn,
  returnProofView,
  HEARD_FOR,
  type AwayWitness
} from './return-proof.ts'

const SEALED_AFTER = 3600_000
const SKIPPED_AFTER = 4_000
export const SILENT_AFTER = 10_000 // browsers say hello every four seconds
const LONGEST_NAME = 14
const CHANGES_THE_HAND = ['deal', 'pick', 'act', 'skip']

// When each connection was last heard from, by "token connection". A token alone says when its last connection ended.
export type Heard = Record<string, number>
export interface StoredRoom {
  v: number
  text: string
  heard: Heard
  presenceMarks?: Record<string, string>
}
export type Message = Record<string, any>

export const randomBelow: E.Rng = below => {
  const limit = Math.floor(2 ** 32 / below) * below
  const box = new Uint32Array(1)
  do crypto.getRandomValues(box)
  while (box[0] >= limit)
  return box[0] % below
}

export function newId() {
  const bytes = [...crypto.getRandomValues(new Uint8Array(9))]
  return bytes.map(b => b.toString(36).padStart(2, '0')).join('')
}

const isChips = (x: unknown): x is E.Chips =>
  Array.isArray(x) &&
  x.length === 3 &&
  x.every(n => Number.isInteger(n) && n >= 0)

const isCardPlaces = (x: unknown) =>
  Array.isArray(x) &&
  x.length < 5 &&
  x.every(n => Number.isInteger(n) && n >= 0 && n < 4)

export class Room {
  t = E.newTable()
  playerOf: Record<string, string> = {} // by token
  formerPlayerOf: Record<string, string> = {} // by token: they had this place until another browser claimed it
  lastRequestOf: Record<string, string> = {} // by token, so that a repeated request counts once
  dealtTo: { no: number; tokens: Record<string, string[]> } = {
    no: 0,
    tokens: {}
  } // in hand `no`, by player: the token each hidden card was dealt to
  sealed: { name: string; net: number }[] | null = null // how it ended for everybody
  v = 0
  heard: Heard = {}
  presenceMarks: Record<string, string> = {}
  returningAway?: AwayWitness
  now: number

  constructor(stored?: StoredRoom, now = Date.now()) {
    this.now = now
    if (!stored) return
    const kept = JSON.parse(stored.text)
    this.t = { ...this.t, ...kept.t }
    this.playerOf = kept.owners
    this.formerPlayerOf = kept.before
    this.lastRequestOf = kept.got
    this.dealtTo = kept.dealtTo ?? this.dealtTo
    this.sealed = kept.sealed ?? null
    this.v = stored.v
    this.heard = stored.heard
    this.presenceMarks = stored.presenceMarks ?? {}
  }

  // Rooms in the store were first written with these names, so they stay.
  text() {
    return JSON.stringify({
      t: this.t,
      owners: this.playerOf,
      before: this.formerPlayerOf,
      got: this.lastRequestOf,
      dealtTo: this.dealtTo,
      sealed: this.sealed
    })
  }

  // ---- who is there

  private connectionsOf(player: string) {
    return Object.entries(this.heard).filter(
      ([line]) => this.playerOf[line.split(' ')[0]] === player
    )
  }

  online(player: string) {
    return this.connectionsOf(player).some(
      ([line, at]) => line.includes(' ') && this.now - at < SILENT_AFTER
    )
  }

  lastSeen(player: string) {
    return Math.max(0, ...this.connectionsOf(player).map(([, at]) => at))
  }

  // Changes whenever somebody comes or goes.
  presence() {
    return presenceSignature(this)
  }

  waitingFor() {
    const hand = this.t.hand
    if (!hand || hand.over || hand.due) return []
    if (hand.street > 0) return [hand.seats[hand.turn].id]
    return hand.seats.filter(s => !s.folded && !s.pick).map(s => s.id)
  }

  private untilSkippable(player: string) {
    return Math.max(0, SKIPPED_AFTER - (this.now - this.lastSeen(player)))
  }

  private maySkip(player: string) {
    return this.skippableIn()[player] === 0
  }

  // The people the hand waits for in vain, and in how many milliseconds the others can go on without them.
  private skippableIn() {
    const away = this.waitingFor().filter(p => !this.online(p))
    const cannotChoose = this.waitingFor().filter(p => this.cannotChoose(p))
    return Object.fromEntries([
      ...away.map(p => [p, this.untilSkippable(p)]),
      ...cannotChoose.map(p => [p, 0])
    ]) as Record<string, number>
  }

  private canPlay(p: E.Player) {
    return p.chips > 0 && this.online(p.id)
  }

  // Whoever has the deck: the dealer of the hand, or between hands the last winner. If they can't play, it's the next person clockwise.
  keeper(): string | null {
    const { players, dealer } = this.t
    if (E.playing(this.t)) return dealer
    const from = Math.max(
      0,
      players.findIndex(p => p.id === dealer)
    )
    const clockwise = [...players.slice(from), ...players.slice(0, from)]
    const keeper = clockwise.find(p => this.canPlay(p)) ?? clockwise[0]
    return keeper?.id ?? null
  }

  mayStart(me: string) {
    return me === this.keeper()
  }

  mayDeal(me: string) {
    const hand = this.t.hand
    if (!hand || hand.over)
      return (
        this.mayStart(me) &&
        this.t.players.filter(p => this.canPlay(p)).length > 1
      )
    if (!hand.due) return false
    // The same person deals every card, even after folding. If they're gone, anyone in the hand can.
    return (
      me === this.t.dealer ||
      (!this.online(this.t.dealer!) && hand.seats.some(s => s.id === me))
    )
  }

  // ---- what one person may see

  view(token: string) {
    if (this.sealed)
      return {
        v: this.t.v,
        sealed: this.sealed,
        me: null,
        players: [],
        hand: null,
        skipIn: {}
      }
    const me = this.playerOf[token] ?? null
    const table = E.view(this.t, me, p => this.online(p))
    const { [me ?? '']: _, ...skipIn } = this.skippableIn()
    return {
      ...table,
      ...returnProofView(this),
      hand: this.withoutUnseen(table.hand, token),
      dealer: this.keeper(),
      me,
      ...(!me && this.t.players.length < E.MAX_PLAYERS
        ? { newBuyIn: !!E.seatMix(this.t) }
        : {}),
      was: me ? null : (this.formerPlayerOf[token] ?? null),
      got: this.lastRequestOf[token] ?? null,
      skipIn, // from now, so no clock has to be right
      deal: !!me && this.mayDeal(me),
      needed: !!me && E.needed(this.t, me)
    }
  }

  // ---- hidden cards are only for the browser they were dealt to. Anybody with the link can say "that's me" at the place of somebody
  // who's away, and mustn't get to look at their cards that way.

  private tokenOf(player: string) {
    const tokens = Object.keys(this.playerOf)
    return tokens.find(token => this.playerOf[token] === player) ?? ''
  }

  private rememberWhoWasDealt() {
    const { hand } = this.t
    if (!hand) return
    const isNew = this.dealtTo.no !== hand.no
    const before = isNew ? {} : this.dealtTo.tokens
    const tokens = hand.seats.map(({ id, down }) => {
      const known = (before[id] ?? []).slice(0, down.length) // choosing leaves two of four, which were dealt together
      const added = down.slice(known.length).map(() => this.tokenOf(id))
      return [id, [...known, ...added]]
    })
    this.dealtTo = { no: hand.no, tokens: Object.fromEntries(tokens) }
  }

  private isUnseen(player: string, card: number, token: string) {
    const { hand } = this.t
    if (!E.playing(this.t) || hand!.faceUp || this.dealtTo.no !== hand!.no)
      return false
    const dealtTo = this.dealtTo.tokens[player]?.[card]
    return dealtTo !== undefined && dealtTo !== token
  }

  private cannotChoose(player: string) {
    const isChoosing = this.t.hand?.street === 0
    return isChoosing && this.isUnseen(player, 0, this.tokenOf(player))
  }

  private withoutUnseen(
    hand: ReturnType<typeof E.view>['hand'],
    token: string
  ) {
    const me = this.playerOf[token]
    if (!hand || !me) return hand
    const seats = hand.seats.map(seat => {
      if (seat.id !== me || !seat.down) return seat
      const down = seat.down.map((card, i) =>
        this.isUnseen(me, i, token) ? null : card
      )
      return { ...seat, down }
    })
    return { ...hand, seats }
  }

  // Chips somebody has picked up but not bet, and cards they lift to look at. Everyone sees both at a real table.
  glance(token: string, message: Message) {
    const me = this.playerOf[token]
    const hand = this.t.hand
    if (!me || this.sealed) return null
    const { no = 0, n = 0, street = 0 } = hand ?? {}
    const { v } = this.t
    const atNews = this.t.news?.n ?? 0
    // A delayed gesture must not be attributed to a later hand, turn or card. Old clients send no moment.
    if (
      (message.no !== undefined && message.no !== no) ||
      (message.n !== undefined && message.n !== n) ||
      (message.street !== undefined && message.street !== street) ||
      (message.v !== undefined && message.v !== v) ||
      (message.atNews !== undefined && message.atNews !== atNews)
    )
      return null
    const seen = { id: me, no, n, street, v }
    if (message.t === 'hold') {
      const { x } = message
      // You can also take chips up to exchange while somebody else is betting.
      if (!isChips(x)) return null
      const has = E.stacks(this.t, me)
      return x.every((count, i) => count <= has[i])
        ? { held: { ...seen, x, atNews } }
        : null
    }
    if (!hand || hand.over || hand.faceUp) return null
    const seat = hand.seats.find(s => s.id === me)
    const { i } = message
    if (!seat?.pick || seat.folded || !isCardPlaces(i)) return null
    // Only these positions are visible to the owner of this connection. Send positions alone.
    return i.every(
      (index: number) =>
        index < seat.down.length && !this.isUnseen(me, index, token)
    ) && new Set(i).size === i.length
      ? { look: { ...seen, i } }
      : null
  }

  // ---- what people do

  // Says whether anything changed.
  take(token: string, message: Message) {
    this.returningAway = undefined
    if (this.sealed) throw new E.Nope('sealed')
    if (message.i && this.lastRequestOf[token] === message.i) return false
    const me = this.playerOf[token]
    if (message.t === 'remove' || message.t === 'notme')
      checkReturn(this, message, me)
    if (message.t === 'sit' && !me) this.sit(token, message.name)
    else if (message.t === 'claim' && !me) this.claim(token, message.id)
    else if (!me) throw new E.Nope('seat')
    else this.act(token, me, message)

    if (message.i) this.lastRequestOf[token] = String(message.i).slice(0, 40)
    this.dropTokensWithoutPlace(token)
    this.rememberWhoWasDealt()
    if (CHANGES_THE_HAND.includes(message.t)) this.t.v++
    return true
  }

  private sit(token: string, wanted: unknown) {
    const text = typeof wanted === 'string' ? wanted : ''
    const visible = text.replace(/[\p{C}\s]+/gu, ' ')
    const ownName = visible.replace(/^[~ ]+/, '') // a name with ~ in front is a bot's
    const name = ownName.slice(0, LONGEST_NAME).trim()
    if (!name) throw new E.Nope('name')
    if (this.t.players.some(p => p.name === name)) throw new E.Nope('taken')
    const player = newId()
    E.sit(this.t, player, name)
    this.playerOf[token] = player
  }

  // "That's me", from another browser. Only for a place nobody is using, except that its former owner can always take it back.
  private claim(token: string, player: string) {
    const exists = this.t.players.some(p => p.id === player)
    const inUse = this.online(player) && this.formerPlayerOf[token] !== player
    if (!exists || inUse) throw new E.Nope('taken')
    for (const other of Object.keys(this.playerOf)) {
      if (this.playerOf[other] !== player) continue
      delete this.playerOf[other]
      this.formerPlayerOf[other] = player
    }
    this.playerOf[token] = player
    delete this.formerPlayerOf[token]
  }

  private act(token: string, me: string, m: Message) {
    const { t } = this
    switch (m.t) {
      case 'deal':
        this.mustBeCurrent(m, 'v', t.v)
        if (!this.mayDeal(me)) throw new E.Nope('wait')
        return this.deal()
      case 'pick':
        this.mustBeCurrent(m, 'no', t.hand?.no)
        if (this.cannotChoose(me)) throw new E.Nope('wait')
        return E.pick(t, me, m.cards)
      case 'act':
        this.mustBeCurrent(m, 'no', t.hand?.no)
        this.mustBeCurrent(m, 'n', t.hand?.n)
        return E.act(t, me, m.move)
      case 'skip':
        this.mustBeCurrent(m, 'no', t.hand?.no)
        this.mustBeCurrent(m, 'n', t.hand?.n)
        if (!this.maySkip(m.id)) throw new E.Nope('wait')
        return E.skip(t, m.id)
      case 'stack':
        this.mustBeCurrent(m, 'no', t.hand?.no)
        return E.stackWinnings(t, me)
      case 'swap':
        if (m.fromWon !== undefined)
          this.mustBeCurrent(m, 'fromWon', t.hand?.no)
        return void E.swap(t, me, m.k, m.with, m.fromWon !== undefined, true)
      case 'lend':
        if (m.fromWon !== undefined)
          this.mustBeCurrent(m, 'fromWon', t.hand?.no)
        return E.lend(t, me, m.to, m.c, m.fromWon !== undefined)
      case 'reset':
        return this.startOver()
      case 'leave':
        return this.foldAndGo(me)
      case 'notme':
        return returnSeat(this, token, me)
      case 'remove':
        return freeSeat(this, String(m.id), Number(m.awayObservedAt))
      default:
        throw new E.Nope('bad')
    }
  }

  // Refuses what was meant for a table that has moved on since.
  private mustBeCurrent(message: Message, field: string, current: unknown) {
    if (message[field] !== current) throw new E.Nope('late')
  }

  private deal() {
    if (E.playing(this.t)) return E.nextCard(this.t)
    const players = this.t.players.filter(p => this.canPlay(p)).map(p => p.id)
    E.deal(this.t, randomBelow, this.now, this.keeper(), players)
  }

  // Going without folding needs no message: the connection ends, and that is all the others see.
  private foldAndGo(me: string) {
    if (!E.needed(this.t, me)) return
    E.quit(this.t, me)
    this.t.v++ // so that a deal somebody pressed before this is refused
  }

  private dropTokensWithoutPlace(asking: string) {
    const hasPlace = (player: string) =>
      this.t.players.some(p => p.id === player)
    for (const tokens of [this.playerOf, this.formerPlayerOf]) {
      for (const token of Object.keys(tokens))
        if (!hasPlace(tokens[token])) delete tokens[token]
    }
    // A browser at the door may still be waiting for its Not me answer.
    const recentlyHeard = new Set(
      Object.entries(this.heard)
        .filter(([, at]) => this.now - at < HEARD_FOR)
        .map(([line]) => line.split(' ')[0])
    )
    for (const token of Object.keys(this.lastRequestOf))
      if (
        !this.playerOf[token] &&
        token !== asking &&
        !recentlyHeard.has(token)
      )
        delete this.lastRequestOf[token]
  }

  // ---- the end. A room is one session with one paper. Once it is sealed nothing in it changes

  // Only while one person has every chip.
  startOver() {
    const { players } = this.t
    const oneHasAll =
      players.length > 1 && players.filter(p => p.chips > 0).length === 1
    if (E.playing(this.t) || !oneHasAll) throw new E.Nope('wait')
    this.seal()
  }

  // Nobody with a place has had it open for one hour. A room nobody has played in has nothing to end.
  isAbandoned() {
    if (this.sealed || !this.t.hands) return false
    const lastSeen = Math.max(
      this.t.at,
      ...this.t.players.map(p => this.lastSeen(p.id))
    )
    return this.now - lastSeen >= SEALED_AFTER
  }

  isOver() {
    return !!this.sealed || this.isAbandoned()
  }

  seal() {
    this.sealed = E.settle(this.t)
    this.t.v++
  }

  nameOf(token: string) {
    return this.t.players.find(p => p.id === this.playerOf[token])?.name
  }

  // Sits somebody down who had a place in the room before this one, if there's room for them.
  welcome(token: string, name: string) {
    const { players } = this.t
    const full = players.length === E.MAX_PLAYERS
    const taken = players.some(p => p.name === name)
    if (this.sealed || this.playerOf[token] || full || taken) return false
    // A successor room can already owe its remaining chips to earlier players.
    if (!E.seatMix(this.t, name)) return false
    this.sit(token, name)
    return true
  }
}
