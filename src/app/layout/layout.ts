// Where every place is on a screen of a certain size. All in pixels, from the top left corner.
import type { Kind } from '../things/thing.ts'
import { laptop } from './laptop.ts'
import { phone } from './phone.ts'

/** Somewhere for words. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}
/** Ground for stacks of chips. Each colour has its own columns, side by side, and what doesn't fit in those stands behind them. */
export interface StackGround {
  is: 'stacks'
  /** How wide a chip is here. */
  size: number
  x: number
  /** Where the bottom chips stand: their lower edge. */
  floor: number
  columns: Record<Kind, number>
}
/** Ground for chips pushed together. */
export interface HeapGround {
  is: 'heap'
  size: number
  /** The middle of it. */
  x: number
  y: number
  spread?: { x: number; y: number }
  flat?: boolean
}
/** Ground for cards in a row. */
export interface CardGround {
  is: 'cards'
  /** How wide a card is here. */
  size: number
  x: number
  y: number
  /** How far one card is from the next. */
  step: number
  /** The sideways offset of a loose top card, when this ground holds the deck. */
  looseX?: number
}
/** One side of the table: a person's things and the words about them. */
export interface Seat {
  name: Box
  tags?: Box
  stacks: StackGround
  count: Box
  /** A word beside a place that can be freed. */
  placeAction?: Box
  /** Start over stands beside the lending outline. */
  outAction?: Box
  bet: StackGround | HeapGround
  /** What they said, by their bet. */
  word: Box
  won: HeapGround
  /** What they won, by the won heap. */
  wonWord: Box
  /** What their cards make, at the end. */
  handName: Box
  deck: CardGround
  hand: CardGround
  open: CardGround
  hidden: CardGround
}
export interface MySeat extends Seat {
  cloth: StackGround
  clothCount: Box
  wordAfterBet?: boolean
  pickName?: Box
}
export interface Layout {
  width: number
  height: number
  me: string
  seats: Record<string, Seat>
  mine: MySeat
  heap: HeapGround
  heapCount: Box
  buttons: Box
  /** Along the top edge: what's about the table and not about a thing on it. */
  strip: Box
  /** Cards with letters you can read at arm's length. */
  bigLetters: boolean
}

export interface Screen {
  width: number
  height: number
}
/** `people` in the order they sit, clockwise, starting with you. */
export function layoutFor(screen: Screen, people: string[]): Layout {
  return screen.width > screen.height && screen.height > 520
    ? laptop(screen, people)
    : phone(screen, people)
}

export const CARD_HEIGHT = 1.4 // for a card 1 wide

/** Empty seats reserve their own places before the first hand. They are not exchange or lending targets. */
export const isFreePlace = (id: string) => id.startsWith('free:')
