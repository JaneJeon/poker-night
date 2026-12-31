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
  const extraHeight = height - DESIGNED.height * s
  const right = width - EDGE * s
  const line = LINE * s
  const deck = 76 * s
  const stackSize = 58 * s
  const buttons = {
    x: middle - 430 * s,
    y: height - 78 * s,
    width: 860 * s,
    height: 60 * s
  }

  const places = {
    1: [across],
    2: [atTheLeft, atTheRight],
    3: [atTheLeft, across, atTheRight]
  }[ids.length]
  const others = Object.fromEntries(
    ids.map((id, i) => [id, places![i]({ width, s, deck, extraHeight })])
  )

  const card = Math.min(145 * s, 123 * s + extraHeight * 0.1)
  const floor = buttons.y - 12 * s
  const handLeft = middle - 345 * s
  const handRight = middle + 345 * s
  const cards = (x: number, step: number): CardGround => {
    return { is: 'cards', size: card, x, y: floor - card * CARD_HEIGHT, step }
  }
  const stacks: StackGround = {
    is: 'stacks',
    size: stackSize,
    x: handRight + 28 * s,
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
  const nameY = floor - card * CARD_HEIGHT - 2 * line - 8 * s
  const deckX = handLeft - deck - 40 * s
  const deckY = floor - deck * CARD_HEIGHT
  const hiddenStep = card * 0.36
  const openStep = Math.min(
    card * 0.81,
    (handRight - handLeft - 2.72 * card - 8 * s) / 3
  )
  const handStep = card * 0.64
  const mine: MySeat = {
    name: {
      x: handLeft,
      y: nameY,
      width: 270 * s,
      height: line * 1.1
    },
    dealName: {
      x: deckX - 38 * s,
      y: deckY - 64 * s,
      width: deck * 2,
      height: line * 1.1
    },
    stacks,
    stackCount: {
      x: stacks.x + widthOf(stacks) + 7 * s,
      y: floor - line,
      width: right - stacks.x - widthOf(stacks) - 7 * s,
      height: line * 1.1
    },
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
      x: deckX,
      y: deckY,
      step: 0
    },
    action: {
      x: handLeft,
      y: nameY - line - 4 * s,
      width: 270 * s,
      height: line
    },
    why: {
      x: handLeft,
      y: nameY + line + 4 * s,
      width: 270 * s,
      height: line
    },
    open: cards(handLeft, openStep),
    hand: cards(handRight - card - 3 * handStep, handStep),
    hidden: cards(handRight - card - 2 * hiddenStep, hiddenStep)
  }
  const heapY = 342 * s + extraHeight * 0.54
  return {
    width,
    height,
    me,
    seats: { ...others, [me]: mine },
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
  extraHeight: number
}
const SIDE_CARD = 104
const SIDE_ROW = SIDE_CARD * 3.1
const SIDE_INSET = 90

const atTheLeft = ({ s, ...side }: Side) =>
  atTheSide(SIDE_INSET * s, (SIDE_INSET + SIDE_ROW + 3) * s, 'left', {
    s,
    ...side
  })
const atTheRight = ({ width, s, ...side }: Side) => {
  const x = width - (SIDE_INSET + SIDE_ROW) * s
  return atTheSide(x, x - 120 * s, 'right', { width, s, ...side })
}

/** At the sides, the name and chips sit over the cards, with the bet nearer the heap. */
function atTheSide(
  x: number,
  betX: number,
  from: 'left' | 'right',
  { s, deck, extraHeight }: Side
): TheirSeat {
  const top = 100 * s + extraHeight * 0.7
  const line = LINE * s
  const size = 40 * s
  const floor = top + line + size * STACKS
  const card = SIDE_CARD * s
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: x + 45 * s,
    floor,
    stands: FOUR_WIDE
  }
  const deckX = from === 'left' ? x - deck - 4 * s : x + SIDE_ROW * s + 4 * s
  const betFloor = floor + 94 * s
  const bet = { ...stacks, size: 44 * s, x: betX, floor: betFloor, stands: BET }
  const word = {
    x: betX,
    y: betFloor - bet.size * BETS - line,
    width: (from === 'left' ? 128 : 112) * s,
    height: line
  }
  const cardsY = floor + 10 * s
  const underCards = {
    x,
    y: cardsY + card * CARD_HEIGHT + 12 * s,
    width: SIDE_ROW * s,
    height: line
  }
  return {
    name: { x: x + 20 * s, y: top, width: 200 * s, height: line },
    stacks,
    stackCount: countBeside(stacks, line, s),
    bet,
    word,
    won: {
      is: 'heap',
      size: 34 * s,
      x: betX + 46 * s,
      y: betFloor - 22 * s,
      spread: { x: 0.75, y: 1 }
    },
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: floor - deck * CARD_HEIGHT,
      step: 0
    },
    action: underCards,
    handName: underCards,
    cards: {
      is: 'row',
      size: card,
      from: 'left',
      x,
      y: cardsY,
      width: SIDE_ROW * s,
      step: { open: card * 0.5, hidden: card * 0.13, shown: card * 0.34 }
    }
  }
}

function countBeside(stacks: StackGround, line: number, s: number) {
  return {
    x: stacks.x + widthOf(stacks) + 8 * s,
    y: stacks.floor - line,
    width: 76 * s,
    height: line
  }
}

/** Across from you, the name and stacks share the middle line, with the cards below. */
function across({ width, s, deck, extraHeight }: Side): TheirSeat {
  const top = 12 * s
  const line = LINE * s
  const size = 40 * s
  const card = Math.min(126 * s, 114 * s + extraHeight * 0.055)
  const middle = width / 2
  const rowWidth = card * 3.3
  const cardsX = middle - rowWidth / 2
  const floor = top + line + size * STACKS
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: middle,
    floor,
    stands: FOUR_WIDE
  }
  stacks.x = middle - (widthOf(stacks) + 68 * s) / 2
  const cardsY = floor + 10 * s
  const underCards = {
    x: cardsX,
    y: cardsY + card * CARD_HEIGHT + 6 * s,
    width: middle - 54 * s - cardsX,
    height: line
  }
  const bet = {
    ...stacks,
    size: 44 * s,
    x: cardsX + rowWidth + 14 * s,
    floor: cardsY + 50 * s,
    stands: BET
  }
  const word = {
    x: bet.x,
    y: bet.floor - bet.size * BETS - line,
    width: 128 * s,
    height: line
  }
  return {
    name: { x: middle - 110 * s, y: top, width: 220 * s, height: line },
    stacks,
    stackCount: countBeside(stacks, line, s),
    bet,
    word,
    won: {
      is: 'heap',
      size: 34 * s,
      x: bet.x + 46 * s,
      y: bet.floor - 22 * s,
      spread: { x: 0.75, y: 1 }
    },
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: cardsX - deck - 18 * s,
      y: top + 28 * s,
      step: 0
    },
    action: underCards,
    handName: underCards,
    cards: {
      is: 'row',
      size: card,
      from: 'left',
      x: cardsX,
      y: cardsY,
      width: rowWidth,
      step: { open: card * 0.55, hidden: card * 0.13, shown: card * 0.38 }
    }
  }
}
