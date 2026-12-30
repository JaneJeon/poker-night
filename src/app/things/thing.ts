// A thing: one chip or one card. It keeps its id from the first moment to the last.
import { CASE_CAPACITY, type Chips } from '../../engine.ts'
import type { CardPlace, ChipPlace, Place } from './place.ts'

export type Kind = 'black' | 'red' | 'white'
/** In the order the rules count them in: [blacks, reds, whites]. */
export const KINDS = ['black', 'red', 'white'] as const
export const VALUE: Record<Kind, number> = { black: 50, red: 10, white: 1 }
/** No stack is higher than this. */
export const HIGH = 10

interface Lying<P extends Place> {
  readonly id: string
  readonly place: P
  /** Its spot in that place, counted from 0 and per colour. For chips that lie in stacks the first ten are the first stack. */
  readonly spot: number
}
export interface Chip extends Lying<ChipPlace> {
  readonly is: 'chip'
  readonly kind: Kind
  /** While it's taken up and not said: the spot in your stacks it came from. */
  readonly from: number | null
}
export interface Card extends Lying<CardPlace> {
  readonly is: 'card'
  /** Which card it is, 0 to 51, as far as you know. */
  readonly face: number | null
  /** Which side is up on the table. In your hand you see the face although the others see the back. */
  readonly up: boolean
}
export type Thing = Chip | Card
export type Things = readonly Thing[]

export const isChip = (t: Thing): t is Chip => t.is === 'chip'
export const isCard = (t: Thing): t is Card => t.is === 'card'
export const chipsIn = (things: Things, place: ChipPlace, kind?: Kind) =>
  things.filter(
    (t): t is Chip =>
      isChip(t) && t.place === place && (!kind || t.kind === kind)
  )
export const cardsIn = (things: Things, place: CardPlace) =>
  things
    .filter((t): t is Card => isCard(t) && t.place === place)
    .sort((a, b) => a.spot - b.spot)

export const count = (chips: readonly Chip[]) =>
  KINDS.map(k => chips.filter(c => c.kind === k).length) as Chips
export const worthOf = (chips: readonly Chip[]) =>
  chips.reduce((sum, c) => sum + VALUE[c.kind], 0)

/** The case as it stands on the title, closed, with every chip in it and the whole deck squared. This list is all there ever is. */
export const CASE: Record<Kind, number> = {
  black: CASE_CAPACITY[0],
  red: CASE_CAPACITY[1],
  white: CASE_CAPACITY[2]
}
export const DECK = 52
export const unpacked = (): Things => [
  ...KINDS.flatMap(kind =>
    Array.from({ length: CASE[kind] }, (_, spot): Chip => {
      return {
        id: `${kind}${spot}`,
        is: 'chip',
        kind,
        place: 'case',
        spot,
        from: null
      }
    })
  ),
  ...Array.from({ length: DECK }, (_, spot): Card => {
    return {
      id: `card${spot}`,
      is: 'card',
      face: null,
      up: false,
      place: 'deck',
      spot
    }
  })
]

/** The lowest spots nothing lies in. A chip always has the ones below it to lie on. */
export function free(taken: Iterable<number>, n: number): number[] {
  const full = new Set(taken)
  const out: number[] = []
  for (let i = 0; out.length < n; i++) if (!full.has(i)) out.push(i)
  return out
}
/** The same things, with some of them changed. What isn't in there stays the very same object, so nothing is drawn anew for it. */
export const changed = (things: Things, next: ReadonlyMap<string, Thing>) =>
  next.size ? things.map(t => next.get(t.id) ?? t) : things
