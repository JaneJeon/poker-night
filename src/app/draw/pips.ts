// Where the suit signs sit on a card, 100 wide and 140 high. A spot is either in the middle or in both side columns.
import type { Rank } from './rank.ts'

export interface Row {
  y: number
  sides: boolean
}
const middle = (y: number): Row => ({ y, sides: false })
const sides = (y: number): Row => ({ y, sides: true })

const TWO = [middle(25.5), middle(114.5)]
const FOUR = [sides(25.5), sides(114.5)]
const SIX = [...FOUR, sides(70)]
const EIGHT = [...FOUR, sides(54.9), sides(85.1)]

export const PIPS: Partial<Record<Rank, Row[]>> = {
  2: TWO,
  3: [...TWO, middle(70)],
  4: FOUR,
  5: [...FOUR, middle(70)],
  6: SIX,
  7: [...SIX, middle(47.7)],
  8: [...SIX, middle(47.7), middle(92.3)],
  9: [...EIGHT, middle(70)],
  10: [...EIGHT, middle(40.2), middle(99.8)],
  A: [middle(70)]
}
