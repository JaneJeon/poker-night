// A phone held upright: the others in rows at the top, the heap under them, and you at the bottom.
import type { CardGround, Layout, Screen, Seat, StackGround } from './layout.ts'

const DESIGNED = { width: 440, height: 728 }
const STRIP = 34
const MARGIN = 14
const HAS = { black: 1, red: 1, white: 2 }
const OTHER_HAS = { black: 1, red: 1, white: 2 }
const BETS = { black: 1, red: 1, white: 2 }
const OTHER_BETS = { black: 1, red: 1, white: 1 }

export function phone({ width, height }: Screen, people: string[]): Layout {
  const s = Math.min(width / DESIGNED.width, height / DESIGNED.height)
  const margin = MARGIN * s
  const [me, ...others] = people
  const fromRight = (x: number) => width - x * s
  const fromBottom = (y: number) => height - y * s
  const seats: Record<string, Seat> = {}
  const rowHeight =
    (others.length <= 1 ? 196 : others.length === 2 ? 128 : 100) * s
  const rowsStart = (STRIP + (others.length > 1 ? 9 : 0)) * s
  others.forEach((id, i) => {
    seats[id] = row(width, rowsStart + i * rowHeight, s, others.length)
  })

  const rowsEnd = rowsStart + others.length * rowHeight
  const usualRowsEnd = STRIP * s + others.length * rowHeight
  const heapY = Math.max(rowsEnd + 12 * s, (usualRowsEnd + fromBottom(345)) / 2)
  const heap = {
    is: 'heap' as const,
    size: 27 * s,
    x: others.length === 3 ? width * 0.68 : width / 2,
    y: heapY
  }
  const stacks: StackGround = {
    is: 'stacks',
    size: 46 * s,
    x: margin,
    floor: fromBottom(101),
    columns: HAS
  }
  const card = 84 * s
  const twoSeats = others.length <= 1
  // Leave a full second row of chips when two people share the table.
  const cardsY = fromBottom(twoSeats ? 365 : 290)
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
  const betX = (twoSeats ? 174 : 114) * s
  const clothX = fromRight(210)
  const mine = {
    name: { x: margin, y: laneTop, width: 180 * s, height: 30 * s },
    stacks,
    count: {
      x: margin,
      y: ownFloor + 2 * s,
      width: 190 * s,
      height: 20 * s
    },
    bet: {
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
    word: { x: betX, y: paidFloor + 2 * s, width: 200 * s, height: 20 * s },
    won: { is: 'heap', size: 32 * s, x: clothX + 81 * s, y: ownFloor - 34 * s },
    wonWord: { x: clothX, y: ownFloor + 2 * s, width: 185 * s, height: 26 * s },
    handName: {
      x: twoSeats ? clothX : margin,
      y: twoSeats ? laneTop - 18 * s : fromBottom(336),
      width: twoSeats ? 190 * s : width - 2 * margin,
      height: 27 * s
    },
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
      width: 190 * s,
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
      x: heap.x + 2.6 * heap.size,
      y: heapY - 14 * s,
      width: 70 * s,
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

/** Fixed places within the row, with cards, chips and a paid bet never placed over the labels. Fewer people get larger rows. */
function row(width: number, top: number, s: number, people: number): Seat {
  const roomy = people <= 2
  const alone = people <= 1
  const floor = top + (alone ? 121 : roomy ? 62 : 66) * s
  const chips = (alone ? 34 : roomy ? 28 : 18.5) * s
  const margin = MARGIN * s
  const stacksX = margin
  const betX = (alone ? 110 : roomy ? 14 : 151) * s
  const betFloor = roomy ? top + (alone ? 160 : 104) * s : top + 66 * s
  const card = (alone ? 76 : roomy ? 65 : 54) * s
  const deckX = (alone ? 14 : roomy ? 146 : 209) * s
  // On the four-seat table, use the space between the deck and the common right edge for all seven cards.
  const deckGap = 8 * s
  const step = roomy
    ? card * 0.32
    : (DESIGNED.width * s - margin - deckX - deckGap - 2 * card) / 6
  const cardsX = width - margin - card - 6 * step
  const cards = (x: number): CardGround => ({
    is: 'cards',
    size: card,
    x,
    y: top + (alone ? 15 : roomy ? 2 : 10) * s,
    step
  })
  const nameWidth = 132 * s
  const wordX = roomy ? betX : 130 * s
  const betWord = {
    x: wordX,
    y: roomy ? betFloor + 1 * s : top + 86 * s,
    width: roomy
      ? Math.max(54 * s, cardsX - betX - 5 * s)
      : deckX - wordX - 4 * s,
    height: roomy ? 22 * s : 14 * s
  }
  return {
    name: {
      x: stacksX,
      y: roomy ? top : top + 67 * s,
      width: nameWidth,
      height: (roomy ? 22 : 17) * s
    },
    count: {
      x: stacksX,
      y: roomy ? floor + 1 * s : top + 84 * s,
      width: 88 * s,
      height: (roomy ? 22 : 16) * s
    },
    placeAction: {
      x: roomy ? stacksX + 96 * s : betX,
      y: floor + 1 * s,
      width: roomy
        ? Math.max(60 * s, cardsX - stacksX - 101 * s)
        : cardsX - betX - 5 * s,
      height: 22 * s
    },
    stacks: {
      is: 'stacks',
      size: chips,
      x: stacksX,
      floor,
      columns: roomy ? OTHER_HAS : { black: 1, red: 2, white: 4 }
    },
    bet: {
      is: 'stacks',
      size: chips,
      x: betX,
      floor: betFloor,
      columns: OTHER_BETS
    },
    word: betWord,
    won: {
      is: 'heap',
      size: chips,
      x: betX + 28 * s,
      y: betFloor - chips * 0.6
    },
    wonWord: betWord,
    handName: {
      x: cardsX,
      y: roomy ? top + card * 1.4 + (alone ? 18 : 4) * s : top + 86 * s,
      width: width - cardsX - 6 * s,
      height: 14 * s
    },
    deck: {
      is: 'cards',
      size: card,
      x: deckX,
      y: alone ? top + 148 * s : top + (roomy ? 2 : 8) * s,
      step: 0,
      ...(!roomy ? { looseX: 0 } : {})
    },
    hand: cards(cardsX + 3 * step),
    open: cards(cardsX + 3 * step),
    hidden: cards(cardsX)
  }
}
