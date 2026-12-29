// The outline: this thing is not here, and this is its place. Either the table is waiting for it there, or it could land there.
// These are the ones the table waits for. Where carried things could land is the hand's business.
import { exact, worth, type Chips } from '../../engine.ts'
import { callRemainder } from '../things/call.ts'
import { youChoose } from './lit.ts'
import type { Theirs } from '../things/place.ts'
import type { Said } from '../things/said.ts'
import { cardsIn, chipsIn, count, type Things } from '../things/thing.ts'

export type Outline =
  /** Chips somebody still owes, on their own bet spot, colour by colour. */
  | { of: 'chips'; place: Theirs<'bet'> | 'cloth'; chips: Chips }
  /** The cards you still have to choose, in the two spots. */
  | { of: 'cards'; place: 'spots'; cards: number }
  /** Where the stacks of somebody without chips stood. Chips carried there are lent. */
  | { of: 'stack'; place: Theirs<'stacks'> }

export function outlines(said: Said, things: Things): Outline[] {
  return [...owed(said, things), ...spots(said, things), ...outOfChips(said)]
}

/** Everybody who still has to answer a bet shows what it costs them. What you've laid out fills it. */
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
    const chips = mine
      ? callRemainder(said, laid, n)
      : owedChips(person.has, n, hand.street > 1)
    return chips && worth(chips)
      ? [{ of: 'chips', place: mine ? 'cloth' : `bet:${seat.id}`, chips }]
      : []
  })
}
/** For the other seats we can show what their stacks might pay. These are their obligations, as seen before they choose any chips. */
function owedChips(has: Chips, n: number, black: boolean): Chips {
  const fewest: Chips = black
    ? [Math.floor(n / 50), Math.floor((n % 50) / 10), n % 10]
    : [0, Math.floor(n / 10), n % 10]
  return exact(has, n, black) ?? fewest
}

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
