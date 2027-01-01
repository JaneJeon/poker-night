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
  // A short screen still needs a full fingertip for the action row.
  // Scale only the cloth left above those buttons.
  const s = Math.min(
    width / DESIGNED.width,
    height / DESIGNED.height,
    Math.max(1, height - 44) / (DESIGNED.height - 60)
  )
  const [me, ...ids] = people
  const middle = width / 2
  const extraHeight = Math.max(
    0,
    height - DESIGNED.height * s - Math.max(0, 44 - 60 * s)
  )
  const right = middle + (DESIGNED.width / 2 - EDGE) * s
  const line = LINE * s
  const deck = 76 * s
  const stackSize = 58 * s
  // Share height beyond the reference table between the places, not just
  // the empty ground between the heap and your cards.
  const below = 18 * s + extraHeight * 0.12
  const buttonHeight = Math.max(44, 60 * s)
  const actionWidth = Math.min(Math.max(0, width - 24), Math.max(500, 860 * s))
  const buttons = {
    x: middle - actionWidth / 2,
    y: height - below - buttonHeight,
    width: actionWidth,
    height: buttonHeight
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
  const floor = buttons.y - 15 * s - extraHeight * 0.16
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
    size: 46 * s,
    x: middle - 49 * s,
    floor: floor - card * CARD_HEIGHT - 18 * s,
    stands: BET
  }
  const cloth = {
    ...bet,
    size: 55 * s,
    x: bet.x + widthOf(bet) + 38 * s,
    floor: floor - card * CARD_HEIGHT - 10 * s,
    stands: CLOTH
  }
  const word = {
    x: bet.x,
    y: bet.floor - bet.size * BETS - line,
    width: cloth.x - bet.x - 6 * s,
    height: line
  }
  const nameY = floor - card * CARD_HEIGHT - 2 * line - 8 * s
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
    won: {
      is: 'heap',
      size: 42 * s,
      x: middle + 30 * s,
      y: bet.floor - 41 * s,
      spread: { x: 0.93, y: 0.72 }
    },
    wonWord: {
      ...word,
      x: middle - word.width / 2 + 30 * s,
      y: bet.floor - 106 * s - line
    },
    deck: {
      is: 'cards',
      size: deck,
      x: handLeft - deck - 40 * s,
      y: floor - deck * CARD_HEIGHT,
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
  // Between the two bets, count the common chips at their side.
  // At 800 high the far commitment ends at 327 and your amount starts
  // at 410. A full heap here spans 334 to 398, including the back rows.
  const heapY = 374 * s + extraHeight * 0.43
  return {
    width,
    height,
    me,
    seats: { ...others, [me]: mine },
    others,
    mine,
    heap: {
      is: 'heap',
      size: 39 * s,
      x: middle,
      y: heapY,
      spread: { x: 0.88, y: 0.36 }
    },
    heapCount: {
      x: middle,
      y: heapY - 15 * s,
      width: 128 * s,
      height: 30 * s,
      at: 'beside'
    },
    buttons,
    strip: {
      x: EDGE * s,
      y: 14 * s,
      width: width - 2 * EDGE * s,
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
const SIDE_DISTANCE = 448

/** A person's name, chips and the count beside them form one group.
 * The four fixed stack positions keep their places as chips come and go. */
function owner(center: number, top: number, s: number) {
  const line = LINE * s
  const size = 40 * s
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: center,
    floor: top + line + size * STACKS,
    stands: FOUR_WIDE
  }
  const gap = 8 * s
  const count = 48 * s // the usual three digits
  const width = widthOf(stacks) + gap + count
  stacks.x = center - width / 2
  return {
    stacks,
    name: {
      x: center - 130 * s,
      y: top,
      width: 260 * s,
      height: line
    },
    stackCount: {
      x: stacks.x + widthOf(stacks) + gap,
      y: stacks.floor - line,
      width: 72 * s,
      height: line
    }
  }
}

const atTheLeft = (side: Side) => atTheSide(-1, side)
const atTheRight = (side: Side) => atTheSide(1, side)

/** Cards face their owner's name. Put the deck outside, the bet inside. */
function atTheSide(
  direction: -1 | 1,
  { width, s, deck, extraHeight }: Side
): TheirSeat {
  const center = width / 2 + direction * SIDE_DISTANCE * s
  const top = 145 * s + extraHeight * 0.55
  const line = LINE * s
  const person = owner(center, top, s)
  const { stacks } = person
  const { floor } = stacks
  const card = SIDE_CARD * s
  const half = (SIDE_ROW * s) / 2
  const deckX =
    direction < 0 ? center - half - deck - 8 * s : center + half + 8 * s
  const betX = direction < 0 ? center + half + 22 * s : center - half - 153 * s
  const betFloor = floor + 12 * s + card * CARD_HEIGHT * 0.85
  const bet = { ...stacks, size: 44 * s, x: betX, floor: betFloor, stands: BET }
  const word = {
    x: betX,
    y: betFloor - bet.size * BETS - line,
    width: 132 * s,
    height: line
  }
  const cardsY = floor + 12 * s
  const underCards = {
    x: center - half,
    y: cardsY + card * CARD_HEIGHT + 12 * s,
    width: 2 * half,
    height: line
  }
  return {
    ...person,
    bet,
    word,
    won: {
      is: 'heap',
      size: 34 * s,
      x: betX + 56 * s,
      y: betFloor - 22 * s,
      spread: { x: 0.8, y: 1 }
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
      from: 'center',
      x: center,
      y: cardsY,
      width: 2 * half,
      step: { open: card * 0.5, hidden: card * 0.13, shown: card * 0.34 }
    }
  }
}

/** Nothing at the far place depends on there already being cards there. */
function across({ width, s, deck, extraHeight }: Side): TheirSeat {
  const middle = width / 2
  const top = 7 * s + extraHeight * 0.1
  const person = owner(middle, top, s)
  const line = LINE * s
  const card = Math.min(126 * s, 92 * s + extraHeight * 0.15)
  const rowWidth = card * 3.3
  const cardsY = person.stacks.floor + 10 * s
  const underCards = {
    x: middle - rowWidth / 2,
    y: cardsY + card * CARD_HEIGHT + 6 * s,
    width: rowWidth,
    height: line
  }
  // The far bet belongs below the far cards. Its words stand beside it,
  // leaving the vertical space for the chips, including a stack of ten.
  const bet = {
    ...person.stacks,
    size: 36 * s,
    x: middle + 8 * s,
    floor: cardsY + card * CARD_HEIGHT + 66 * s,
    stands: BET
  }
  const word = {
    x: middle - 124 * s,
    y: cardsY + card * CARD_HEIGHT + 4 * s,
    width: 124 * s,
    height: line
  }
  // At showdown keep the newly won chips beside the winner's stacks.
  const winnings = person.stacks.x + widthOf(person.stacks) + 110 * s
  return {
    ...person,
    bet,
    word,
    won: {
      is: 'heap',
      size: 34 * s,
      x: winnings + 61 * s,
      y: person.stacks.floor - 30 * s,
      spread: { x: 0.7, y: 1 }
    },
    wonWord: { x: winnings, y: top, width: 144 * s, height: line },
    deck: {
      is: 'cards',
      size: deck,
      x: middle - rowWidth / 2 - deck - 20 * s,
      y: top + 30 * s,
      step: 0
    },
    action: underCards,
    handName: underCards,
    cards: {
      is: 'row',
      size: card,
      from: 'center',
      x: middle,
      y: cardsY,
      width: rowWidth,
      step: { open: card * 0.55, hidden: card * 0.13, shown: card * 0.38 }
    }
  }
}
