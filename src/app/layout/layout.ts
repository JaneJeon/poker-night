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
/** Where a stack stands: which column, counted in chips from the left, and how many rows behind the front one. */
export type Stand = readonly [column: number, row: number]
/** Ground for stacks of chips. The first stack of a colour has its own stand, the second another, and none of them ever moves. */
export interface StackGround {
  is: 'stacks'
  /** How wide a chip is here. */
  size: number
  x: number
  /** Where the bottom chips stand: their lower edge. */
  floor: number
  stands: Record<Kind, readonly Stand[]>
}
/** Ground for chips pushed together. */
export interface HeapGround {
  is: 'heap'
  size: number
  /** The middle of it. */
  x: number
  y: number
  /** How far apart they lie, where there's less room than on an open table. */
  spread?: { x: number; y: number }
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
}
/** Ground for all the cards somebody else has, however many there are. */
export interface RowGround {
  is: 'row'
  size: number
  /** The line the row begins on or ends on. */
  from: 'left' | 'right'
  x: number
  y: number
  /** How far an open card is from the next, a hidden one, and any of them once all are turned over. */
  step: { open: number; hidden: number; shown: number }
  /** How wide the row may get while a word stands beside it. The hidden ones lie closer together before it gets wider. */
  width: number
}
/** One side of the table: a person's things and the words about them. */
export interface Seat {
  /** Who it is, how much they have, and what else there is to say about them, in one line. */
  name: Box
  stacks: StackGround
  /** A separate count beside the stacks where the table has room for it. */
  stackCount?: Box
  /** What they have bet this round, with the outline of what they still owe. */
  bet: StackGround
  /** What they said. It begins where their bet begins. */
  word: Box
  won: HeapGround
  /** What they won, by the won heap. */
  wonWord: Box
  deck: CardGround
  /** What can be done about this place when its owner is away or out of chips. */
  action: Box
}
export interface TheirSeat extends Seat {
  cards: RowGround
  /** What their cards make, once hands are compared. On a phone it goes on in the line of the name, which then reaches to here. */
  handName: Box | { inNameUpTo: number }
}
export interface MySeat extends Seat {
  /** Before the first deal, the cue belongs beside the full deck. */
  dealName?: Box
  /** Chips still yours, laid out before saying the bet. */
  cloth: StackGround
  clothCount: Box
  hand: CardGround
  open: CardGround
  hidden: CardGround
  /** Why something can't be done. */
  why: Box
}
export interface Layout {
  width: number
  height: number
  me: string
  seats: Record<string, Seat>
  others: Record<string, TheirSeat>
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
