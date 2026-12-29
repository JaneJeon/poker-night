// A laptop or anything wider: the others sit round the table, the heap is in the middle, and you're at the bottom.
import type { CardGround, Layout, Screen, Seat, StackGround } from './layout.ts'

const DESIGNED = { width: 1040, height: 728 }
const STRIP = 30
const HAS = { black: 1, red: 1, white: 2 }
const BETS = { black: 1, red: 1, white: 2 }

export function laptop({ width, height }: Screen, people: string[]): Layout {
  const s = Math.min(width / DESIGNED.width, height / DESIGNED.height)
  const [me, ...others] = people
  const middle = width / 2
  const centre = (x: number) => middle + (x - DESIGNED.width / 2) * s
  const fromBottom = (y: number) => height - y * s
  const seats: Record<string, Seat> = {}
  const sideTop = height * 0.27
  const sideScale = s * (others.length === 2 ? 1.12 : 1)
  const topScale = s * (others.length === 1 ? 1.25 : 1)
  const around = {
    left: () => side(30 * sideScale, 236 * sideScale, sideTop, sideScale),
    top: () =>
      across(
        centre(others.length === 1 ? 260 : 300),
        (STRIP + 6) * s,
        topScale
      ),
    right: () =>
      side(width - 216 * sideScale, width - 346 * sideScale, sideTop, sideScale)
  }
  const places = {
    1: [around.top],
    2: [around.left, around.right],
    3: [around.left, around.top, around.right]
  }[others.length]
  others.forEach((id, i) => {
    seats[id] = places![i]()
  })

  const stacks: StackGround = {
    is: 'stacks',
    size: 44 * s,
    x: centre(680),
    floor: fromBottom(96),
    columns: HAS
  }
  const card = 88 * s
  const cards = (x: number, step: number): CardGround => {
    return { is: 'cards', size: card, x, y: fromBottom(280), step: card * step }
  }
  const betX = centre(435)
  const betFloor = fromBottom(328)
  const clothFloor = stacks.floor
  const mine = {
    name: {
      x: centre(230),
      y: fromBottom(340),
      width: 185 * s,
      height: 30 * s
    },
    stacks,
    count: {
      x:
        stacks.x +
        stacks.size * 1.05 * (HAS.black + HAS.red + HAS.white) +
        6 * s,
      y: fromBottom(112),
      width: 70 * s,
      height: 28 * s
    },
    outAction: {
      x: stacks.x,
      y: stacks.floor + 2 * s,
      width: 190 * s,
      height: 28 * s
    },
    bet: {
      is: 'stacks',
      size: stacks.size,
      x: betX,
      floor: betFloor,
      columns: BETS
    },
    cloth: {
      is: 'stacks',
      size: stacks.size,
      x: centre(435),
      floor: clothFloor,
      columns: BETS
    },
    word: {
      x: betX,
      y: betFloor + 2 * s,
      width: 150 * s,
      height: 24 * s
    },
    won: { is: 'heap', size: 30 * s, x: centre(610), y: betFloor - 40 * s },
    wonWord: {
      x: centre(690),
      y: betFloor - 52 * s,
      width: 150 * s,
      height: 26 * s
    },
    handName: {
      x: centre(230),
      y: fromBottom(317),
      width: 300 * s,
      height: 28 * s
    },
    deck: {
      is: 'cards',
      size: card,
      x: centre(136),
      y: fromBottom(280),
      step: 0
    },
    hand: cards(centre(650) - card * 2.5, 0.5),
    open: cards(centre(230), 0.5),
    hidden: cards(centre(650) - card * 1.72, 0.36),
    clothCount: {
      x: centre(435),
      y: clothFloor + 2 * s,
      width: 60 * s,
      height: 24 * s
    }
  } as const
  seats[me] = mine
  const heapY = height * 0.41
  return {
    width,
    height,
    me,
    seats,
    mine,
    heap: { is: 'heap', size: 34 * s, x: middle, y: heapY },
    heapCount: {
      x: middle - 50 * s,
      y: heapY + 34 * s,
      width: 100 * s,
      height: 30 * s
    },
    buttons: {
      x: centre(230),
      y: fromBottom(68),
      width: 420 * s,
      height: 50 * s
    },
    strip: { x: 0, y: 0, width, height: STRIP * s },
    bigLetters: false
  }
}

const CARD = 66
const STEP = 20

/** Somebody at the left or the right: name and stacks, their cards under them, and their bet towards the middle. */
function side(x: number, betX: number, top: number, s: number): Seat {
  const floor = top + 76 * s
  const words = floor + 1 * s
  // The right seat's deck sits above its count, within the right edge of the cloth.
  const right = betX < x
  const cards = (steps: number): CardGround => {
    return {
      is: 'cards',
      size: CARD * s,
      x: x + steps * STEP * s,
      y: floor + 32 * s,
      step: STEP * s
    }
  }
  return {
    name: { x, y: words, width: 110 * s, height: 24 * s },
    count: { x: x + 112 * s, y: words, width: 50 * s, height: 24 * s },
    outAction: { x: x + 112 * s, y: words, width: 105 * s, height: 24 * s },
    placeAction: { x, y: floor + 151 * s, width: 186 * s, height: 26 * s },
    stacks: { is: 'stacks', size: 26 * s, x, floor, columns: HAS },
    bet: { is: 'stacks', size: 26 * s, x: betX, floor, columns: BETS },
    word: { x: betX, y: floor + 6 * s, width: 130 * s, height: 22 * s },
    won: { is: 'heap', size: 24 * s, x: betX + 56 * s, y: floor - 26 * s },
    wonWord: { x: betX, y: words, width: 130 * s, height: 22 * s },
    handName: { x, y: floor + 128 * s, width: 186 * s, height: 22 * s },
    deck: {
      is: 'cards',
      size: CARD * s,
      x: x + (right ? 136 : 166) * s,
      y: floor - (right ? 96 : 64) * s,
      step: 0
    },
    hand: cards(3),
    open: cards(3),
    hidden: cards(0)
  }
}

/** Somebody across the table: name and stacks, their cards beside them, and their bet under those. */
function across(x: number, top: number, s: number): Seat {
  const floor = top + 76 * s
  const words = floor + 1 * s
  const cardsX = x + 224 * s
  const betX = x + 214 * s
  const betFloor = floor + 88 * s
  const cards = (steps: number): CardGround => {
    return {
      is: 'cards',
      size: CARD * s,
      x: cardsX + steps * STEP * s,
      y: top,
      step: STEP * s
    }
  }
  return {
    name: { x, y: words, width: 110 * s, height: 24 * s },
    count: { x: x + 112 * s, y: words, width: 50 * s, height: 24 * s },
    outAction: { x: x + 112 * s, y: words, width: 105 * s, height: 24 * s },
    placeAction: { x, y: words + 25 * s, width: 186 * s, height: 26 * s },
    stacks: { is: 'stacks', size: 26 * s, x, floor, columns: HAS },
    bet: {
      is: 'stacks',
      size: 26 * s,
      x: betX,
      floor: betFloor,
      columns: BETS
    },
    word: {
      x: betX + 112 * s,
      y: betFloor - 24 * s,
      width: 130 * s,
      height: 22 * s
    },
    won: { is: 'heap', size: 24 * s, x: betX + 56 * s, y: betFloor - 34 * s },
    wonWord: {
      x: betX + 112 * s,
      y: betFloor - 24 * s,
      width: 130 * s,
      height: 22 * s
    },
    handName: { x: cardsX, y: top + 96 * s, width: 186 * s, height: 22 * s },
    deck: {
      is: 'cards',
      size: CARD * s,
      x: x - 72 * s,
      y: floor - 66 * s,
      step: 0
    },
    hand: cards(3),
    open: cards(3),
    hidden: cards(0)
  }
}
