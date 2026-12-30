// A thing: one chip or one card. It keeps its id from the first moment to the last.
import type { Chips } from '../../engine.ts'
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

/** The case as it stands on the title, closed, with every chip in it and the whole deck squared. A room can come to need more (settle.ts). */
export const CASE: Record<Kind, number> = { black: 40, red: 40, white: 80 }
export const DECK = 52
export const unpacked = (): Things => [
  ...KINDS.flatMap(kind => inCase(kind, 0, CASE[kind])),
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

/** Chips in the case, from this number up to that one. */
const inCase = (kind: Kind, from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, i): Chip => {
    const spot = from + i
    const id = `${kind}${spot}`
    return { id, is: 'chip', kind, place: 'case', spot, from: null }
  })
/** With at least so many chips of each colour. */
export function withAtLeast(things: Things, n: Chips): Things {
  const more = KINDS.flatMap((kind, i) =>
    inCase(
      kind,
      things.filter(isChip).filter(c => c.kind === kind).length,
      n[i]
    )
  )
  return more.length ? [...things, ...more] : things
}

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
