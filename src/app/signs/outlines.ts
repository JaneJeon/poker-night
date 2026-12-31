// The outline: this thing is not here, and this is its place. Either the table is waiting for it there, or it could land there.
// These are the ones the table waits for. Where carried things could land is the hand's business.
import { exact, NONE, plus, worth, type Chips } from '../../engine.ts'
import { callRemainder } from '../things/call.ts'
import { youChoose } from './lit.ts'
import type { ChipPlace, Theirs } from '../things/place.ts'
import type { Carrying } from '../state/target.ts'
import type { Said } from '../things/said.ts'
import { cardsIn, chipsIn, count, type Things } from '../things/thing.ts'
import { landings } from './landings.ts'

export type Outline =
  /** Chips somebody still owes, on their own bet spot, colour by colour. */
  | { of: 'chips'; place: Theirs<'bet'>; chips: Chips }
  /** The cards you still have to choose, in the two spots. */
  | { of: 'cards'; place: 'spots'; cards: number }
  /** Where the stacks of somebody without chips stood. Chips carried there are lent. */
  | { of: 'stack'; place: Theirs<'stacks'> }

export function outlines(said: Said, things: Things): Outline[] {
  return [...owed(said, things), ...spots(said, things), ...outOfChips(said)]
}

/** The outlines that are actually drawn, including an offer while you carry chips. */
export function visibleOutlines(state: Carrying & { quiet: boolean }) {
  const { table, things, quiet } = state
  const stacks = new Map<ChipPlace, Chips>()
  if (!table) return { stacks, awaited: [] }
  const carried = landings(state)
  const bet: ChipPlace = `bet:${table.me}`
  const awaited = (quiet ? [] : outlines(table, things)).filter(
    outline =>
      !(outline.place === bet || outline.of === 'stack') ||
      !carried.some(landing => landing.place === outline.place)
  )
  for (const { place, chips } of [...awaited.flatMap(asChips), ...carried])
    stacks.set(place, more(stacks.get(place) ?? NONE, chips))
  return { stacks, awaited }
}

const more = (a: Chips, b: Chips) => a.map((n, i) => Math.max(n, b[i])) as Chips
const A_STACK: Chips = [0, 0, 5]
function asChips(o: Outline): { place: ChipPlace; chips: Chips }[] {
  if (o.of === 'chips') return [{ place: o.place, chips: o.chips }]
  return o.of === 'stack' ? [{ place: o.place, chips: A_STACK }] : []
}

/** Everybody who still owes a call shows the chips that would land on their bet spot. */
function owed(said: Said, things: Things): Outline[] {
  const laid = count(chipsIn(things, 'cloth'))
  const hand = said.hand
  if (!hand || hand.over || hand.due || hand.street === 0) return []
  return hand.seats.flatMap((seat): Outline[] => {
    const person = said.players.find(p => p.id === seat.id)
    if (seat.folded || !person) return []
    const n = Math.min(hand.high - seat.bet, person.chips)
    if (n <= 0) return []
    const mine = seat.id === said.me
    const black = hand.street > 1
    const rest = mine && worth(laid) <= n ? callRemainder(said, laid, n) : null
    const chips = mine
      ? rest && plus(laid, rest)
      : (exact(person.has, n, black) ?? changed(n, black))
    return chips && worth(chips)
      ? [{ of: 'chips', place: `bet:${seat.id}`, chips }]
      : []
  })
}
/** What somebody will pay who has to change a chip first, because their own can't make the amount. */
const changed = (n: number, black: boolean) => exact([99, 99, 99], n, black)!

function spots(said: Said, things: Things): Outline[] {
  if (!youChoose(said)) return []
  const cards = 2 - cardsIn(things, 'spots').length
  return cards > 0 ? [{ of: 'cards', place: 'spots', cards }] : []
}

function outOfChips(said: Said): Outline[] {
  return said.players
    .filter(p => p.chips === 0 && !playsOn(said, p.id))
    .map((p): Outline => ({ of: 'stack', place: `stacks:${p.id}` }))
}
/** All in: no chips in the stacks, but still in the hand, with everything on the bet spot or in the pile. */
function playsOn(said: Said, who: string): boolean {
  const hand = said.hand
  const seat = hand?.seats.find(s => s.id === who)
  return !!hand && !hand.over && !!seat && !seat.folded
}
