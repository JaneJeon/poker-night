// A laptop or anything wider: the others sit round the table, the heap is in the middle, and you're at the bottom.
import {
  CARD_HEIGHT,
  type CardGround,
  type Layout,
  type MySeat,
  type Screen,
  type StackGround,
  type TheirSeat
} from './layout.ts'
import { widthOf } from './spot.ts'
import { BET, CLOTH, FOUR_WIDE } from './stands.ts'

const DESIGNED = { width: 1470, height: 800 }
const EDGE = 32
const STRIP = 36
const LINE = 31 // a line of words
// For a chip 1 wide:
const STACKS = 2.1 // how high a stack of ten is with two more rows behind it
const BETS = 1.65 // and the highest a bet gets

export function laptop({ width, height }: Screen, people: string[]): Layout {
  const s = Math.min(width / DESIGNED.width, height / DESIGNED.height)
  const [me, ...ids] = people
  const middle = width / 2
  const right = width - EDGE * s
  const line = LINE * s
  const deck = 76 * s
  const stackSize = 58 * s
  const buttons = {
    x: middle - 325 * s,
    y: height - 78 * s,
    width: 650 * s,
    height: 60 * s
  }

  const places = {
    1: [across],
    2: [atTheLeft, atTheRight],
    3: [atTheLeft, across, atTheRight]
  }[Math.min(3, ids.length)]
  const others = Object.fromEntries(
    ids.slice(0, 3).map((id, i) => [id, places![i]({ width, s, deck })])
  )

  const card = 123 * s
  const floor = buttons.y - 12 * s
  const handLeft = buttons.x
  const handRight = buttons.x + buttons.width
  const cards = (x: number, step: number): CardGround => {
    return { is: 'cards', size: card, x, y: floor - card * CARD_HEIGHT, step }
  }
  const stacks: StackGround = {
    is: 'stacks',
    size: stackSize,
    x: handRight + 26 * s,
    floor,
    stands: FOUR_WIDE
  }
  const bet: StackGround = {
    is: 'stacks',
    size: 55 * s,
    x: middle - 46 * s,
    floor: floor - card * CARD_HEIGHT - 10 * s,
    stands: BET
  }
  const cloth = { ...bet, x: bet.x + widthOf(bet) + 20 * s, stands: CLOTH }
  const word = {
    x: bet.x,
    y: bet.floor - bet.size * BETS - line,
    width: cloth.x - bet.x - 6 * s,
    height: line
  }
  const nameY = floor - stackSize * STACKS - line - 2 * s
  const hiddenStep = card * 0.36
  const mine: MySeat = {
    name: {
      x: stacks.x,
      y: nameY,
      width: right - stacks.x,
      height: line * 1.1
    },
    stacks,
    bet,
    cloth,
    clothCount: {
      x: cloth.x + widthOf(cloth) + 6 * s,
      y: cloth.floor - line,
      width: 65 * s,
      height: line
    },
    word,
    won: { is: 'heap', size: 42 * s, x: bet.x + 60 * s, y: bet.floor - 26 * s },
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: right - deck,
      y: floor - deck * CARD_HEIGHT,
      step: 0
    },
    why: {
      x: stacks.x,
      y: floor + 6 * s,
      width: right - stacks.x,
      height: line
    },
    open: cards(handLeft, 97 * s),
    hand: cards(handRight - card - 3 * 84 * s, 84 * s),
    hidden: cards(handRight - card - 2 * hiddenStep, hiddenStep)
  }
  const heapY = 336 * s
  return {
    width,
    height,
    me,
    // Whoever looks in from the door of a full room sees the fourth person where their own place would be.
    seats: { ...others, [me]: mine, ...(ids[3] && { [ids[3]]: mine }) },
    others,
    mine,
    heap: {
      is: 'heap',
      size: 44 * s,
      x: middle,
      y: heapY,
      spread: { x: 1, y: 0.8 }
    },
    heapCount: {
      x: middle - 60 * s,
      y: heapY + 38 * s,
      width: 120 * s,
      height: 30 * s
    },
    buttons,
    strip: {
      x: EDGE * s,
      y: 4 * s,
      width: right - EDGE * s,
      height: STRIP * s
    },
    bigLetters: false
  }
}

interface Side {
  width: number
  s: number
  deck: number
}
const SIDE_CARD = 104
const SIDE_ROW = SIDE_CARD * 2.8 // seven cards, one three tenths of a card from the next

const atTheLeft = ({ s, ...side }: Side) =>
  atTheSide(EDGE * s, (EDGE + SIDE_ROW + 36) * s, 'left', { s, ...side })
const atTheRight = ({ width, s, deck }: Side) => {
  const x = width - (EDGE + SIDE_ROW) * s
  return atTheSide(x, x - 150 * s, 'right', { width, s, deck })
}

/** Somebody at the left or the right: their stacks, their cards under them, and their bet towards the middle. */
function atTheSide(
  x: number,
  betX: number,
  from: 'left' | 'right',
  { s, deck }: Side
): TheirSeat {
  const top = 176 * s
  const line = LINE * s
  const size = 40 * s
  const floor = top + line + size * STACKS
  const card = SIDE_CARD * s
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x,
    floor,
    stands: FOUR_WIDE
  }
  const deckX = x + widthOf(stacks) + 18 * s
  // Nearer the heap than their stacks.
  const betFloor = floor + 112 * s
  const bet = {
    ...stacks,
    size: 44 * s,
    x: betX,
    floor: betFloor,
    stands: BET
  }
  const word = {
    x: betX,
    y: betFloor - bet.size * BETS - line,
    width: 140 * s,
    height: line
  }
  const cardsY = floor + 14 * s
  const underCards = {
    x,
    y: cardsY + card * CARD_HEIGHT + 6 * s,
    width: SIDE_ROW * s,
    height: line
  }
  return {
    name: { x, y: top, width: deckX - 8 * s - x, height: line },
    stacks,
    bet,
    word,
    won: { is: 'heap', size: 34 * s, x: betX + 46 * s, y: betFloor - 22 * s },
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: floor - deck * CARD_HEIGHT,
      step: 0
    },
    action: { ...word, y: betFloor - 46 * s, height: 44 * s },
    handName: underCards,
    cards: {
      is: 'row',
      size: card,
      from,
      x: from === 'left' ? x : x + SIDE_ROW * s,
      y: cardsY,
      width: card * 2.8,
      step: { open: card * 0.3, hidden: card * 0.15, shown: card * 0.3 }
    }
  }
}

/** Somebody across the table: their stacks and beside them their cards, and their bet under those. */
function across({ width, s, deck }: Side): TheirSeat {
  const top = (STRIP + 6) * s
  const line = LINE * s
  const size = 40 * s
  const card = 114 * s
  const middle = width / 2
  const x = middle - 300 * s
  const floor = top + line + size * STACKS
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x,
    floor,
    stands: FOUR_WIDE
  }
  const deckX = x + widthOf(stacks) + 18 * s
  const underStacks = { x, y: floor + 8 * s, width: 240 * s, height: line }
  const bet = {
    ...stacks,
    size: 44 * s,
    x: middle - 46 * s,
    floor: top + card * CARD_HEIGHT + 6 * s + line + 44 * s * BETS,
    stands: BET
  }
  const word = {
    x: bet.x,
    y: bet.floor - bet.size * BETS - line,
    width: 300 * s,
    height: line
  }
  return {
    name: { x, y: top, width: deckX - 8 * s - x, height: line },
    stacks,
    bet,
    word,
    won: { is: 'heap', size: 34 * s, x: bet.x + 46 * s, y: bet.floor - 22 * s },
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: floor - deck * CARD_HEIGHT,
      step: 0
    },
    action: { ...word, y: bet.floor - 46 * s, width: 140 * s, height: 44 * s },
    handName: underStacks,
    cards: {
      is: 'row',
      size: card,
      from: 'left',
      x: deckX + deck + 24 * s,
      y: top,
      width: card * 2.8,
      step: { open: card * 0.3, hidden: card * 0.15, shown: card * 0.3 }
    }
  }
}
