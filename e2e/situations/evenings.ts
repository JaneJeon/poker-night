// Evenings played by dice, in a real room, and every table somebody got to see in them.
import * as E from '../../src/engine.ts'
import { Room } from '../../src/room.ts'
import { about, type View } from './questions.ts'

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

/** Moves chips about without making any, so that somebody has a lot, nothing, one white, or a colour less. */
function upset({ players }: E.Table, random: Random) {
  const from = players[random(players.length)]
  const to = players[random(players.length)]
  const move = (giver: E.Player, taker: E.Player, chips: E.Chips) => {
    giver.has = E.plus(giver.has, chips, -1)
    taker.has = E.plus(taker.has, chips)
    for (const person of [giver, taker]) person.chips = E.worth(person.has)
  }
  if (from === to) return
  const [blacks, reds, whites] = from.has
  const kind = random(7)
  if (kind === 0) move(from, to, from.has)
  else if (kind === 1)
    for (const person of players.filter(other => other !== to && random(5)))
      move(person, to, person.has)
  else if (kind < 4) {
    const colour = random(2) ? 2 : random(3)
    const chips = from.has.map((n, i) => (i === colour ? n : 0)) as E.Chips
    if (E.worth(chips) < from.chips) move(from, to, chips)
  } else if (kind < 6) {
    if (whites) move(from, to, [blacks, reds, whites - 1])
  } else {
    // One person has nothing but blacks, and all of them.
    for (const person of players.filter(other => other !== to))
      move(person, to, [person.has[0], 0, 0])
    move(to, from, [0, to.has[1], to.has[2]])
  }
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
  for (let i = random(4); i > 0; i--) upset(table, random)
  table.dealer = IDS[random(people)]
  for (let hands = 0; hands < 3; hands++) {
    comeAndGo()
    look()
    const inn = table.players
      .filter(({ id, chips }) => chips && !offline.has(id))
      .map(({ id }) => id)
    if (inn.length < 2) break
    E.deal(table, random, 0, room.keeper(), inn)
    play()
    look()
  }
  if (!table.hands) return // there's nothing to end
  room.seal()
  see(room.view('stranger'))
}

let found: Map<string, View> | null = null
/** One table for each set of answers that comes up. The dice are always the same, so the pictures are too. */
export function possible(evenings = 12_000, seed = 11) {
  if (found && evenings === 12_000) return found
  const tables = new Map<string, View>()
  const random = dice(seed)
  for (let i = 0; i < evenings; i++)
    evening(random, view => {
      const answers = JSON.stringify(about(view))
      if (!tables.has(answers)) tables.set(answers, structuredClone(view))
    })
  if (evenings === 12_000) found = tables
  return tables
}
