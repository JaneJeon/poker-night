// Evenings played by dice, in a real room, and every table somebody got to see in them.
import * as E from '../../src/engine.ts'
import { Room } from '../../src/room.ts'
import { returnRequest } from '../../test/return-proof.ts'
import { about, QUESTIONS, type View } from './questions.ts'
import { HANDS } from './hands.ts'

type Random = (below: number) => number

export function dice(seed: number): Random {
  let last = seed
  return below => {
    last = (last * 48271) % 2147483647
    return last % below
  }
}

const IDS = ['me', 'mom', 'dad', 'sis']
const SHORT = ['Me', 'Mom', 'Dad', 'Sis']
const LONG = ['Me', '할아버지할머니', 'Grandma Sophia', 'Maximiliana']

/** A room in which some lines are down. Whoever's line has been down for a while can be left behind. */
function view(room: Room, offline: Set<string>, isLate: boolean, me: string) {
  room.heard = {}
  for (const id of IDS)
    if (offline.has(id)) room.heard[id] = room.now - (isLate ? 5000 : 1000)
    else room.heard[`${id} 1`] = room.now
  return room.view(me)
}

function bet(table: E.Table, random: Random) {
  const { id } = table.hand!.seats[table.hand!.turn]
  const options = E.options(table, id)!
  const free: E.Move = options.check ? { k: 'check' } : { k: 'call' }
  let move: E.Move = free
  if (!random(7)) move = { k: 'fold' }
  else if (options.max && !random(3))
    move = {
      k: 'raise',
      to: random(3)
        ? Math.min(options.max, options.min + random(12))
        : options.max
    }
  try {
    E.act(table, id, move)
  } catch {
    // They don't have the right chips for it.
    const first = E.owes(table, id)?.change
    if (first) E.swap(table, id, first.k, first.who)
    else E.act(table, id, options.check ? free : { k: 'fold' })
  }
}

function evening(random: Random, see: (view: View) => void) {
  const room = new Room(undefined, 1e9)
  const table = room.t
  const people = random(5)
  const names = random(4) ? SHORT : LONG
  const offline = new Set<string>()
  const linesDrop = !random(3)
  const everybodyMakesReds = !random(3) // of their whites, and then can't pay a small bet
  const sit = (id: string) => {
    E.sit(table, id, names[IDS.indexOf(id)])
    room.playerOf[id] = id
  }

  const look = () => {
    const isLate = !!random(2)
    if (room.playerOf.me && !offline.has('me'))
      see(view(room, offline, isLate, 'me'))
    if (table.players.length && random(6)) return
    see(view(room, offline, isLate, 'stranger'))
    if (!offline.size) return
    room.formerPlayerOf.stranger = [...offline][0]
    see(view(room, offline, isLate, 'stranger'))
    room.formerPlayerOf = {}
  }
  const comeAndGo = () => {
    if (!linesDrop && random(4)) return
    const person = table.players[random(table.players.length)]
    if (offline.delete(person.id)) return
    if (!random(4)) E.quit(table, person.id) // "Fold and leave"
    offline.add(person.id)
  }
  const makeReds = (id: string) => {
    try {
      while (E.player(table, id).has[2] >= 10) E.swap(table, id, 2)
    } catch {
      // Nobody has a red to give.
    }
  }
  const choose = () => {
    const open = table.hand!.seats.filter(seat => !seat.folded && !seat.pick)
    const { id, down } = open[random(open.length)]
    if (!offline.has(id) || !random(3)) E.pick(table, id, down.slice(0, 2))
    else if (random(2)) E.skip(table, id)
    else offline.delete(id)
  }
  const play = () => {
    while (E.playing(table)) {
      look()
      comeAndGo()
      if (!E.playing(table)) return
      look()
      const hand = table.hand!
      const free = IDS.find(id => !room.playerOf[id])
      if (free && !random(12)) sit(free)
      if (hand.due) E.nextCard(table)
      else if (!hand.street) choose()
      else {
        if (everybodyMakesReds || !random(6)) makeReds(hand.seats[hand.turn].id)
        bet(table, random)
      }
    }
  }

  IDS.slice(0, people).forEach(sit)
  look()
  if (people < 2) return
  for (let hands = 0; hands < 8; hands++) {
    comeAndGo()
    look()
    const inn = table.players
      .filter(({ id, chips }) => chips && !offline.has(id))
      .map(({ id }) => id)
    if (inn.length < 2) break
    E.deal(table, random, 0, room.keeper(), inn)
    // A different browser can claim a place during the deal, but cannot see its cards.
    if (inn.includes('me')) {
      const copy = new Room(
        { text: room.text(), v: room.v, heard: { ...room.heard } },
        room.now
      )
      const other = copy.t.hand!.seats.find(seat => seat.id !== 'me')!
      copy.take(other.id, {
        t: 'pick',
        no: copy.t.hand!.no,
        cards: other.down.slice(0, 2)
      })
      delete copy.heard['me 1']
      copy.heard.me = copy.now - 5000
      copy.take('returning', { t: 'claim', id: 'me' })
      copy.heard['returning 1'] = copy.now
      see(copy.view('returning'))
    }
    play()
    look()
    // Free an offline person's place after a hand, using the same room action as the table.
    if (table.players.length === 4 && !E.playing(table)) {
      const gone = table.players.find(person => offline.has(person.id))
      const here = table.players.find(person => !offline.has(person.id))
      if (gone && here) {
        view(room, offline, false, here.id)
        room.take(here.id, returnRequest(room, here.id, 'remove', gone.id))
        offline.delete(gone.id)
        look()
      }
    }
  }
  if (!table.hands) return // there's nothing to end
  room.seal()
  see(room.view('stranger'))
}

// Small hands for states that need a particular history, including a freed place.
function witnesses(see: (view: View) => void) {
  const game = (ids = ['me', 'mom']) => {
    const room = new Room(undefined, 1e9)
    const t = room.t
    // Seed the players who played the first hand with stable IDs.
    for (const id of ids) {
      E.sit(t, id, id)
      room.playerOf[id] = id
      room.heard[`${id} 1`] = room.now
    }
    // Later names are entered through the room, so Not me can distinguish a
    // fresh name from an already established place.
    const sit = (token: string) => {
      room.take(token, { t: 'sit', name: token })
      room.heard[`${token} 1`] = room.now
      return room.playerOf[token]
    }
    E.deal(t, () => 0, room.now, 'me', ids)
    for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
    E.nextCard(t)
    while (!t.hand!.due) {
      const id = t.hand!.seats[t.hand!.turn].id
      E.act(t, id, { k: 'check' })
    }
    E.nextCard(t)
    const id = t.hand!.seats[t.hand!.turn].id
    E.act(t, id, { k: 'raise', to: E.options(t, id)!.max })
    while (!t.hand!.due) E.act(t, t.hand!.seats[t.hand!.turn].id, { k: 'call' })
    while (E.playing(t)) E.nextCard(t)
    return {
      room,
      t,
      sit,
      loser: t.players.find(p => !p.chips)!.id,
      winner: t.players.find(p => p.chips)!.id
    }
  }
  {
    // Two players borrow just enough for the next ante. The winner still has 897.
    const ids = ['me', 'mom', 'dad']
    const { room, t, winner, loser } = game(ids)
    for (const id of ids) if (id !== winner) E.lend(t, winner, id, [0, 0, 1])
    E.deal(t, () => 0, room.now, winner, ids)
    for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
    E.nextCard(t)
    see(room.view(loser))
  }
  {
    const { room, t, sit, loser, winner } = game()
    const dad = sit('dad')
    E.lend(t, dad, loser, [0, 0, 1])
    E.deal(t, () => 0, room.now, winner, ['me', 'mom', dad])
    delete room.heard[`${loser} 1`]
    room.heard[loser] = room.now - 5000
    room.take('dad', { t: 'skip', id: loser, no: t.hand!.no, n: t.hand!.n })
    room.heard[`${loser} 1`] = room.now
    see(room.view(loser))
    for (const seat of t.hand!.seats.filter(s => !s.folded && !s.pick))
      E.pick(t, seat.id, seat.down.slice(0, 2))
    delete room.heard[`${winner} 1`]
    room.heard[winner] = room.now - 5000
    see(room.view(loser))
  }
  {
    const room = new Room(undefined, 1e9)
    const t = room.t
    for (const id of ['me', 'mom']) {
      E.sit(t, id, id)
      room.playerOf[id] = id
      room.heard[`${id} 1`] = room.now
    }
    E.deal(t, () => 0, room.now, 'me', ['me', 'mom'])
    const other = t.hand!.seats.find(s => s.id === 'mom')!
    room.take('mom', {
      t: 'pick',
      no: t.hand!.no,
      cards: other.down.slice(0, 2)
    })
    delete room.heard['me 1']
    room.heard.me = room.now - 5000
    room.take('returning', { t: 'claim', id: 'me' })
    room.heard['returning 1'] = room.now
    see(room.view('returning'))
  }
  for (const last of ['none', 'no whites', 'one colour gone', 'a lot']) {
    const { room, t, sit, loser, winner } = game()
    sit('dad')
    sit('sis')
    if (last === 'no whites') {
      while (E.player(t, winner).has[2] >= 10) E.swap(t, winner, 2)
      E.lend(t, winner, loser, [0, 1, 0])
    }
    if (last === 'one colour gone') E.lend(t, winner, loser, [0, 0, 1])
    const removed = last === 'a lot' ? loser : winner
    delete room.heard[`${removed} 1`]
    room.heard[removed] = room.now - 5000
    room.take('dad', returnRequest(room, 'dad', 'remove', removed))
    see(room.view(last === 'a lot' ? winner : loser))
    // A newcomer can fill the vacant place, and can also return it before playing.
    sit('new')
    see(room.view(last === 'a lot' ? winner : loser))
    room.take('new', returnRequest(room, 'new', 'notme', room.playerOf['new']))
    room.take('sis', returnRequest(room, 'sis', 'notme', room.playerOf['sis']))
    room.take('dad', returnRequest(room, 'dad', 'notme', room.playerOf['dad']))
    see(room.view(last === 'a lot' ? winner : loser))
  }
  // Saved tables from the earlier generator, before the rule preserving used
  // seats. Load them through the room's older storage format. A later return
  // still has to work, even when the same path could no longer create the room.
  const storedRoom = (t: E.Table, owners: Record<string, string>) =>
    new Room(
      {
        text: JSON.stringify({
          t,
          owners,
          before: {},
          got: {},
          dealtTo: { no: 0, tokens: {} },
          sealed: null
        }),
        v: 0,
        heard: Object.fromEntries(
          Object.keys(owners).map(token => [`${token} 1`, t.at])
        )
      },
      t.at
    )
  const oldTable = (): E.Table => ({
    ...E.newTable(),
    v: 1,
    hands: 1,
    no: 1,
    at: 1e9
  })
  for (const n of [0, 1]) {
    const t = oldTable()
    t.players = [{ id: 'me', name: 'me', chips: n, has: [0, 0, n], lent: -n }]
    t.dealer = 'me'
    t.putAway = [{ name: 'mom', has: n ? [11, 4, 9] : [12, 0, 0], lent: n }]
    t.loans = n ? [{ from: 'mom', to: 'me', n }] : []
    t.news = { n: n ? 6 : 5, k: 'sat', who: 'new' }
    see(storedRoom(t, { me: 'me' }).view('me'))
  }
  // One remaining empty stack, or no seats at all, after a three-player hand.
  for (const remaining of [true, false]) {
    const t = oldTable()
    t.players = remaining
      ? [{ id: 'dad', name: 'dad', chips: 0, has: E.NONE, lent: 0 }]
      : []
    t.dealer = remaining ? 'dad' : null
    t.putAway = [
      { name: 'me', has: [0, 1, 0], lent: -10 },
      { name: 'mom', has: [17, 4, 0], lent: 10 },
      ...(!remaining ? [{ name: 'dad', has: E.NONE, lent: 0 }] : [])
    ]
    t.loans = [{ from: 'mom', to: 'me', n: 10 }]
    t.news = {
      n: remaining ? 6 : 9,
      k: 'sat',
      who: remaining ? 'new' : 'guest'
    }
    const room = storedRoom(t, remaining ? { dad: 'dad' } : {})
    room.take('me', { t: 'sit', name: 'me' })
    room.heard['me 1'] = room.now
    see(room.view('me'))
  }
  {
    // A wealthy winner can still need small change before answering a bet.
    const { room, t, sit, loser, winner } = game(['me', 'mom', 'dad'])
    const sis = sit('sis')
    E.lend(t, winner, loser, [0, 0, 9])
    while (E.player(t, winner).has[2] >= 10) E.swap(t, winner, 2, sis)
    E.deal(t, () => 0, room.now, winner, [winner, sis])
    for (const seat of t.hand!.seats) E.pick(t, seat.id, seat.down.slice(0, 2))
    E.nextCard(t)
    if (t.hand!.seats[t.hand!.turn].id === winner)
      E.act(t, winner, { k: 'check' })
    E.act(t, sis, { k: 'raise', to: 2 })
    see(room.view(winner))
  }
  {
    // Someone can hold every chip still at the table and have less than 600.
    // The person whose place was freed has 310 kept aside.
    const { room, t, sit, loser, winner } = game(['me', 'mom', 'dad'])
    sit('sis')
    E.lend(t, winner, loser, [5, 6, 0])
    delete room.heard[`${loser} 1`]
    room.heard[loser] = room.now - 5000
    room.take('sis', returnRequest(room, 'sis', 'remove', loser))
    room.take('sis', returnRequest(room, 'sis', 'notme', room.playerOf.sis))
    see(room.view(winner))
  }
  {
    const { room, t, loser, winner } = game()
    E.lend(t, winner, loser, [0, 0, 1])
    E.deal(t, () => 0, room.now, winner, [winner, loser])
    delete room.heard[`${loser} 1`]
    room.heard[loser] = room.now - 5000
    room.take(winner, { t: 'skip', id: loser, no: t.hand!.no, n: t.hand!.n })
    see(room.view(winner))
  }
}

let found: Map<string, View> | null = null
/** One table for each set of answers that comes up. The dice are always the same, so the pictures are too. */
export function possible(evenings = 12_000, seed = 12) {
  if (found && evenings === 12_000 && seed === 12) return found
  const tables = new Map<string, View>()
  const random = dice(seed)
  const observe = (view: View) => {
    const answers = about(view)
    for (const [question, { answers: allowed }] of Object.entries(QUESTIONS))
      if (!allowed.includes(answers[question as keyof typeof QUESTIONS]))
        throw new Error(
          `Unknown answer to ${question}: ${answers[question as keyof typeof QUESTIONS]}`
        )
    const eligibility = Object.entries(HANDS)
      .filter(([, hand]) => hand.available(view))
      .map(([name]) => name)
    const key = JSON.stringify({ answers, eligibility })
    if (!tables.has(key)) tables.set(key, structuredClone(view))
  }
  witnesses(observe)
  for (let i = 0; i < evenings; i++) evening(random, observe)
  if (evenings === 12_000 && seed === 12) found = tables
  return tables
}
