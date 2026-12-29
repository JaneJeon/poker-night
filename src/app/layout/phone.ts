// A phone held upright: the others in rows at the top, the heap under them, and you at the bottom.
import type {
  CardGround,
  Layout,
  MySeat,
  Screen,
  Seat,
  StackGround
} from './layout.ts'
import { MARGIN, PHONE_WIDTH, phoneRow } from './phone-row.ts'

const DESIGNED = { width: PHONE_WIDTH, height: 728 }
const STRIP = 34
const HAS = { black: 1, red: 1, white: 2 }
const BETS = { black: 1, red: 1, white: 2 }

export function phone({ width, height }: Screen, people: string[]): Layout {
  const s = Math.min(width / DESIGNED.width, height / DESIGNED.height)
  const margin = MARGIN * s
  const [me, ...others] = people
  const compact = others.length === 3
  const fromRight = (x: number) => width - x * s
  const fromBottom = (y: number) => height - y * s
  const seats: Record<string, Seat> = {}
  const rowHeight =
    (others.length <= 1 ? 196 : others.length === 2 ? 128 : 100) * s
  const rowsStart = (STRIP + (others.length > 1 && !compact ? 9 : 0)) * s
  others.forEach((id, i) => {
    seats[id] = phoneRow(
      width,
      rowsStart + i * rowHeight,
      s,
      others.length,
      compact
    )
  })

  const rowsEnd = rowsStart + others.length * rowHeight
  const usualRowsEnd = STRIP * s + others.length * rowHeight
  const heapY = Math.max(rowsEnd + 12 * s, (usualRowsEnd + fromBottom(345)) / 2)
  const twoSeats = others.length <= 1
  const cardsY = fromBottom(twoSeats ? 365 : compact ? 355 : 290)
  const heap = {
    is: 'heap' as const,
    size: 27 * s,
    x: compact ? width - 105 * s : width / 2,
    // With four seats, the pile's upper layers fit between the third row and your cards.
    y: compact ? (rowsEnd + cardsY) / 2 + 7.2 * s : heapY,
    ...(compact ? { spread: { x: 0.74, y: 0.1 } } : {})
  }
  const stacks: StackGround = {
    is: 'stacks',
    size: 46 * s,
    x: margin,
    floor: fromBottom(101),
    columns: HAS
  }
  const card = 84 * s
  // Keep a whole second row of the owner’s stocks clear beneath the cards.
  const cards = (x: number, step: number): CardGround => ({
    is: 'cards',
    size: card,
    x,
    y: cardsY,
    step: card * step
  })
  const laneTop = fromBottom(twoSeats ? 398 : others.length === 3 ? 392 : 425)
  const paidFloor = fromBottom(twoSeats ? 378 : 320)
  const ownFloor = stacks.floor
  const betX = (twoSeats ? 174 : compact ? 7 : 114) * s
  const clothX = fromRight(210)
  const clothWidth = 190 * s
  const resultY = compact
    ? Math.max(rowsEnd + s, cardsY - 42 * s)
    : fromBottom(336)
  const handName = {
    x: twoSeats ? clothX : margin,
    y: twoSeats ? laneTop - 18 * s : resultY,
    width: twoSeats ? 190 * s : width - 2 * margin,
    height: compact
      ? Math.min(27 * s, cardsY - card * 0.16 - s - resultY)
      : 27 * s
  }
  const mine: MySeat = {
    name: compact
      ? { x: margin + 64 * s, y: ownFloor + s, width: 140 * s, height: 26 * s }
      : { x: margin, y: laneTop, width: 180 * s, height: 30 * s },
    ...(compact ? { pickName: handName } : {}),
    stacks,
    count: {
      x: stacks.x,
      y: ownFloor + 2 * s,
      width: (compact ? 60 : 190) * s,
      height: 20 * s
    },
    bet: compact
      ? {
          is: 'heap',
          size: stacks.size,
          x: 120 * s,
          y: (rowsEnd + cardsY) / 2 + 2.36 * s,
          flat: true,
          spread: { x: 1.05, y: 0.02 }
        }
      : {
          is: 'stacks',
          size: stacks.size,
          x: betX,
          floor: paidFloor,
          columns: BETS
        },
    cloth: {
      is: 'stacks',
      size: stacks.size,
      x: clothX,
      floor: ownFloor,
      columns: BETS
    },
    word: compact
      ? {
          x: betX,
          y: (rowsEnd + cardsY) / 2 - 6.64 * s,
          width: (283 - 7) * s,
          height: 18 * s
        }
      : { x: betX, y: paidFloor + 2 * s, width: 200 * s, height: 20 * s },
    wordAfterBet: compact,
    won: { is: 'heap', size: 32 * s, x: clothX + 81 * s, y: ownFloor - 34 * s },
    wonWord: { x: clothX, y: ownFloor + 2 * s, width: 185 * s, height: 26 * s },
    handName,
    deck: {
      is: 'cards',
      size: card,
      x: width - margin - card,
      y: cardsY,
      step: 0
    },
    hand: cards(fromRight(298), 0.42),
    open: cards(margin, 0.34),
    hidden: cards(fromRight(249), 0.34),
    clothCount: {
      x: clothX,
      y: ownFloor + 2 * s,
      width: clothWidth,
      height: 20 * s
    }
  } as const
  seats[me] = mine
  return {
    width,
    height,
    me,
    seats,
    mine,
    heap,
    heapCount: {
      // Leave the whole spread of the heap clear, even when it fills.
      x: heap.x + (compact ? 2 : 2.6) * heap.size,
      y: heap.y - 14 * s,
      width: compact ? width - margin - (heap.x + 2 * heap.size) : 70 * s,
      height: 28 * s
    },
    buttons: {
      x: margin,
      y: fromBottom(68),
      width: width - 2 * margin,
      height: 56 * s
    },
    strip: { x: margin, y: 0, width: width - 2 * margin, height: STRIP * s },
    bigLetters: true
  }
}
