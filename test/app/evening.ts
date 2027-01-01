// Plays whole evenings with the real rules and the real bots, and says after every change how the table looks to somebody.
import { carry, choose, decide, STYLES } from '../../src/bot.ts'
import * as E from '../../src/engine.ts'
import { SWAPS } from '../../src/exchange.ts'
import type { Said } from '../../src/app/things/said.ts'

/** Numbers below `below`, the same ones for the same seed. */
export function dice(seed: number): E.Rng {
  let state = seed >>> 0
  return below => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) % below
  }
}

export const NAMES = ['Ann', 'Ben', 'Cleo', 'Dan']

/** What one person sees of a table, as the server would send it. */
export function saidTo(me: string, table: E.Table): Said {
  const dealer = table.dealer ?? table.players[0]?.id ?? null
  const withChips = table.players.filter(p => p.chips)
  const waitsForDeal = E.playing(table)
    ? !!table.hand!.due
    : withChips.length > 1
  return structuredClone({
    ...E.view(table, me, () => true),
    dealer,
    me,
    deal: waitsForDeal && me === dealer
  })
}

export interface Evening {
  seed: number
  people: number
  hands: number
}
/** One moment of an evening, for whoever looks. */
export type Moment = (me: string) => Said

/** Every table of an evening, one after the other. Now and then somebody exchanges chips beside the game or lends some. */
export function* evening({ seed, people, hands }: Evening): Generator<Moment> {
  const rng = dice(seed)
  const table = E.newTable()
  const moment = (): Moment => {
    const kept = structuredClone(table)
    return me => saidTo(me, kept)
  }
  for (let i = 0; i < people; i++) {
    E.sit(table, `p${i}`, NAMES[i])
    yield moment()
  }
  for (let n = 0; n < hands; n++) {
    if (table.players.filter(p => p.chips).length < 2) return
    E.deal(table, rng)
    yield moment()
    for (const seat of table.hand!.seats) {
      E.pick(table, seat.id, choose(seat.down))
      yield moment()
    }
    while (!table.hand!.over) {
      if (rng(6) === 0 && exchanges(table, rng)) yield moment()
      if (table.hand!.due) E.nextCard(table)
      else yield* turn(table, rng, moment)
      yield moment()
    }
    if (lends(table)) yield moment()
  }
}

/** One decision, and before it the chips somebody has to change for it. */
function* turn(table: E.Table, rng: E.Rng, moment: () => Moment) {
  const hand = table.hand!
  const { id } = hand.seats[hand.turn]
  const style = STYLES[Number(id.slice(1)) % STYLES.length]
  const want =
    wild(table, id, rng) ??
    decide(
      E.view(table, id, () => true),
      id,
      style,
      rng,
      12
    )
  let next = carry(table, id, want)
  while (next.change) {
    if (!change(table, id, next.change.k)) return
    yield moment()
    next = carry(table, id, want)
  }
  E.act(table, id, next.move)
}
/** What no careful player would do: all in, the smallest raise there is, a fold for nothing. */
function wild(table: E.Table, id: string, rng: E.Rng): E.Move | null {
  const { max, min } = E.options(table, id)!
  const roll = rng(40)
  if (roll === 0) return { k: 'fold' }
  if (roll > 2 || !max) return null
  return { k: 'raise', to: roll === 1 ? max : min }
}
function exchanges(table: E.Table, rng: E.Rng) {
  const { id } = table.players[rng(table.players.length)]
  return change(table, id, rng(SWAPS.length))
}
/** The rules let the pile change a chip out of somebody's bet (docs/GAPS.md, exchange.never-with-bet-spot). So here people do it. */
function change(table: E.Table, id: string, swap: number) {
  return table.players.some(other => {
    try {
      E.swap(table, id, swap, other.id)
      return true
    } catch (e) {
      if (e instanceof E.Nope) return false
      throw e
    }
  })
}
function lends(table: E.Table) {
  const broke = table.players.find(p => !p.chips)
  if (!broke) return false
  const rich = table.players.reduce((a, b) => (b.chips > a.chips ? b : a))
  const chips = E.exact(rich.has, Math.floor(rich.chips / 3))
  if (!chips) return false
  E.lend(table, rich.id, broke.id, chips)
  return true
}

/** A four-person table, with the second round waiting for single player's first move. */
export function onSecondRound() {
  const game = E.newTable()
  const people = ['me', '~0', '~1', '~2']
  for (const id of people) E.sit(game, id, id)
  E.deal(game, n => n - 1, 0, people[0])
  const h = game.hand!
  for (const seat of h.seats) E.pick(game, seat.id, seat.down.slice(0, 2))
  E.nextCard(game)
  while (!h.due) E.act(game, h.seats[h.turn].id, { k: 'check' })
  E.nextCard(game)
  while (h.seats[h.turn].id !== people[0])
    E.act(game, h.seats[h.turn].id, { k: 'check' })
  return game
}
