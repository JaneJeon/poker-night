// A phone held upright: the others in rows at the top, the heap under them, and you at the bottom.
import type { CardGround, Layout, Screen, Seat, StackGround } from './layout.ts'

const DESIGNED = { width: 440, height: 728 }
const STRIP = 30
const HAS = { black: 1, red: 2, white: 3 }
const BETS = { black: 1, red: 1, white: 2 }

export function phone({ width, height }: Screen, people: string[]): Layout {
  const s = Math.min(width / DESIGNED.width, height / DESIGNED.height)
  const [me, ...others] = people
  const fromRight = (x: number) => width - x * s
  const fromBottom = (y: number) => height - y * s
  const rowHeight = 86 * s
  const seats: Record<string, Seat> = {}
  others.forEach((id, i) => {
    seats[id] = row(width, STRIP * s + i * rowHeight, s)
  })

  const heapY = STRIP * s + 3 * rowHeight + 28 * s
  const stacks: StackGround = {
    is: 'stacks',
    size: 46 * s,
    x: 14 * s,
    floor: fromBottom(80),
    columns: HAS
  }
  const card = 84 * s
  const cards = (x: number, step: number): CardGround => {
    return { is: 'cards', size: card, x, y: fromBottom(272), step: card * step }
  }
  const laneTop = fromBottom(378)
  const laneFloor = fromBottom(280)
  const betX = 150 * s
  const clothX = fromRight(136)
  const mine = {
    name: { x: 14 * s, y: laneTop, width: 130 * s, height: 30 * s },
    stacks,
    count: { x: 312 * s, y: fromBottom(108), width: 70 * s, height: 28 * s },
    bet: {
      is: 'stacks',
      size: 27 * s,
      x: betX,
      floor: laneFloor,
      columns: BETS
    },
    word: { x: betX, y: laneTop, width: 140 * s, height: 20 * s },
    won: { is: 'heap', size: 24 * s, x: betX + 56 * s, y: laneFloor - 34 * s },
    // At the end nothing lies on the cloth any more, and nobody is waited for: their boxes take what's said about the hand.
    wonWord: { x: clothX, y: laneTop + 30 * s, width: 122 * s, height: 26 * s },
    handName: { x: 14 * s, y: laneTop, width: width - 28 * s, height: 26 * s },
    deck: {
      is: 'cards',
      size: 42 * s,
      x: fromRight(56),
      y: fromBottom(140),
      step: 0
    },
    hand: cards(fromRight(14) - card * 2.5, 0.5),
    open: cards(14 * s, 0.5),
    hidden: cards(fromRight(14) - card * 1.72, 0.36),
    cloth: {
      is: 'stacks',
      size: 30 * s,
      x: clothX,
      floor: laneFloor,
      columns: BETS
    },
    clothCount: { x: clothX, y: laneTop, width: 122 * s, height: 20 * s }
  } as const
  seats[me] = mine
  return {
    width,
    height,
    me,
    seats,
    mine,
    heap: { is: 'heap', size: 25 * s, x: width / 2, y: heapY },
    heapCount: {
      x: width / 2 + 54 * s,
      y: heapY - 14 * s,
      width: 70 * s,
      height: 28 * s
    },
    buttons: {
      x: 14 * s,
      y: fromBottom(68),
      width: width - 28 * s,
      height: 56 * s
    },
    strip: { x: 0, y: 0, width, height: STRIP * s },
    bigLetters: true
  }
}

/** Somebody else's row: deck, stacks under the name, what they bet, and their cards. */
function row(width: number, top: number, s: number): Seat {
  const floor = top + 60 * s
  const words = floor + 1 * s
  const chips = 21 * s
  const stacksX = 50 * s
  const betX = 184 * s
  const card = 58 * s
  const step = card * 0.24
  const cardsX = width - 10 * s - card - 6 * step
  const cards = (x: number): CardGround => {
    return { is: 'cards', size: card, x, y: top + 2 * s, step }
  }
  return {
    name: { x: stacksX, y: words, width: 80 * s, height: 22 * s },
    count: { x: 132 * s, y: words, width: 46 * s, height: 22 * s },
    stacks: { is: 'stacks', size: chips, x: stacksX, floor, columns: HAS },
    bet: { is: 'stacks', size: chips, x: betX, floor, columns: BETS },
    word: { x: betX, y: words, width: 104 * s, height: 22 * s },
    won: { is: 'heap', size: 17 * s, x: betX + 40 * s, y: floor - 26 * s },
    wonWord: { x: betX, y: words, width: 104 * s, height: 22 * s },
    handName: { x: betX, y: top, width: 104 * s, height: 22 * s },
    deck: { is: 'cards', size: 32 * s, x: 10 * s, y: floor - 48 * s, step: 0 },
    hand: cards(cardsX + 3 * step),
    open: cards(cardsX + 3 * step),
    hidden: cards(cardsX)
  }
}
