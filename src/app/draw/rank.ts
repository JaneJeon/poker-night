export const RANKS = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A'
] as const
export type Rank = (typeof RANKS)[number]

/** A card is a number from 0 to 51: the ranks from two to ace, four suits each, clubs first and spades last. */
export const rankOf = (card: number) => RANKS[card >> 2]
export const suitOf = (card: number) => card & 3
export const isRed = (card: number) => suitOf(card) === 1 || suitOf(card) === 2
