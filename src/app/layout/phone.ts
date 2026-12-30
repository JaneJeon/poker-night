// A phone held upright: the others in rows at the top, the heap under them, and you at the bottom. Whatever begins on the left begins on
// the same line, and whatever ends on the right ends on the same line.
import {
  CARD_HEIGHT,
  type Box,
  type Layout,
  type MySeat,
  type Screen,
  type Seat,
  type StackGround,
  type TheirSeat
} from './layout.ts'
import { BET, CLOTH, FOUR_WIDE, SIX_WIDE } from './stands.ts'
import { widthOf } from './spot.ts'

const STRIP = 30
const LINE = 24 // a line of words
// For a chip 1 wide:
const STACK = 1.45 // how high a stack of ten is
const STACKS = 2.1 // with two more rows behind it
const BETS = 1.65 // and the highest a bet gets

export function phone({ width, height }: Screen, people: string[]): Layout {
  const [me, ...ids] = people
  const left = Math.round(width * 0.032)
  const right = width - left
  const deck = width * 0.08
  const buttonsHeight = Math.min(58, height * 0.086)
  const buttonsTop = height - 12 - buttonsHeight

  // Your own place is made from the bottom up, and the rows of the others from the top down. The heap has what's between them.
  const own = Math.min(width * 0.1245, height * 0.0735)
  const ownFloor = buttonsTop - 8
  const ownLine = ownFloor - own * STACK - LINE - 6
  const ownCard = Math.min(width * 0.214, height * 0.127)
  const cardsTop = ownLine - 3 - ownCard * CARD_HEIGHT
  const band = height * 0.105 // room for a stack of ten and the word over it
  const rows = { left, right, deck, top: STRIP, bottom: cardsTop - band }
  const others = theirSeats(ids, rows)

  const betX = Object.values(others)[0]?.bet.x ?? left
  const middle = rows.bottom
  const wordHeight = 21
  const bet: StackGround = {
    is: 'stacks',
    size: Math.min(width * 0.085, (cardsTop - 2 - middle - wordHeight) / STACK),
    x: betX,
    floor: cardsTop - 2,
    stands: BET
  }
  const betEnd = betX + widthOf(bet)
  const gap = width * 0.015
  const cloth = { ...bet, x: left, stands: CLOTH }
  const clothLeft = betX > left + gap
  if (!clothLeft) cloth.x = betEnd + gap
  const clothCountX = cloth.x + widthOf(cloth) + gap
  const clothCountWidth = clothLeft ? betX - clothCountX - gap : width * 0.1
  const heapLeft = Math.max(betEnd, clothCountX + clothCountWidth)
  const heapSize = width * 0.07
  const line = (x: number, y: number, h = LINE): Box => {
    return { x, y, width: right - x, height: h }
  }
  const row = (x: number, step: number) => {
    return { is: 'cards', size: ownCard, x, y: cardsTop, step } as const
  }
  const hiddenStep = ownCard * 0.38
  const handX = left + ownCard * 1.44 + 10
  const mine: MySeat = {
    name: line(left, ownLine, LINE + 4),
    stacks: {
      is: 'stacks',
      size: own,
      x: left,
      floor: ownFloor,
      stands: SIX_WIDE
    },
    bet,
    cloth,
    clothCount: {
      x: clothCountX,
      y: cloth.floor - wordHeight,
      width: clothCountWidth,
      height: wordHeight
    },
    word: {
      x: betX,
      y: middle,
      width: clothLeft ? right - 50 - betX : cloth.x - betX - gap,
      height: wordHeight
    },
    won: wonHeap(bet),
    wonWord: { x: betX, y: middle, width: right - betX, height: wordHeight },
    deck: {
      is: 'cards',
      size: deck,
      x: right - deck,
      y: ownFloor - deck * CARD_HEIGHT,
      step: 0
    },
    why: line(left + 170, ownLine),
    open: row(left, ownCard * 0.44),
    hand: row(handX, (right - ownCard - handX) / 3),
    hidden: row(right - ownCard - 2 * hiddenStep, hiddenStep)
  }
  return {
    width,
    height,
    me,
    seats: { ...others, [me]: mine },
    others,
    mine,
    heap: {
      is: 'heap',
      size: heapSize,
      x: (heapLeft + right) / 2,
      y: cardsTop - heapSize * 0.95,
      spread: { x: 0.75, y: 0.6 }
    },
    heapCount: {
      x: right - 50,
      y: middle,
      width: 50,
      height: wordHeight
    },
    buttons: {
      x: left,
      y: buttonsTop,
      width: right - left,
      height: buttonsHeight
    },
    strip: { x: left, y: 0, width: right - left, height: STRIP },
    bigLetters: true
  }
}

const wonHeap = (bet: StackGround): Seat['won'] => {
  return {
    is: 'heap',
    size: bet.size * 0.8,
    x: bet.x + widthOf(bet) / 2,
    y: bet.floor - bet.size * 0.6,
    spread: { x: 0.5, y: 0.5 }
  }
}

interface Rows {
  left: number
  right: number
  deck: number
  top: number
  bottom: number
}
/** Two others have the same places as three, with more air between them. One has all the room there is. */
function theirSeats(ids: string[], rows: Rows): Record<string, TheirSeat> {
  const high = (rows.bottom - rows.top) / Math.max(1, ids.length)
  const seat = ids.length > 1 ? besideTheBet : overTheBet
  return Object.fromEntries(
    ids.map((id, i) => [id, seat(rows, rows.top + i * high, high)])
  )
}

/** Everything stands side by side: stacks, bet, deck and cards. */
function besideTheBet(rows: Rows, top: number, high: number): TheirSeat {
  const { left, right, deck } = rows
  const width = right + left
  const air = high * 0.045
  const card = Math.min(width * 0.151, (high - 2 * air) / CARD_HEIGHT)
  const bottom = top + high - air
  const nameY = bottom - card * CARD_HEIGHT
  const stacks: StackGround = {
    is: 'stacks',
    size: width * 0.071,
    x: left,
    floor: bottom,
    stands: FOUR_WIDE
  }
  const bet = {
    ...stacks,
    x: left + widthOf(stacks) + width * 0.046,
    stands: BET
  }
  const deckX = bet.x + widthOf(bet) + 5
  // While a hand is played, the longest word there is fits in one line: "Raised to 126". At the end the cards need more room.
  const cardsX = bet.x + width * 0.278
  const shownX = deckX + deck + 1
  const word = {
    x: bet.x,
    y: nameY,
    width: cardsX - 3 - bet.x,
    height: LINE
  }
  return {
    name: { x: left, y: nameY, width: bet.x - 3 - left, height: LINE },
    stacks,
    bet,
    word,
    // The name of their hand may stand over it, so what they won stands under the heap.
    won: { ...wonHeap(bet), y: nameY + LINE + 22 },
    wonWord: { ...word, y: bottom - 18, width: deck * 1.9, height: 20 },
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: bottom - deck * CARD_HEIGHT,
      step: 0
    },
    action: { ...word, y: nameY + LINE + 2, height: bottom - nameY - LINE - 6 },
    handName: { inNameUpTo: shownX },
    cards: {
      is: 'row',
      size: card,
      from: 'right',
      x: right,
      y: nameY,
      width: right - cardsX,
      step: {
        open: card * 0.3,
        hidden: card * 0.14,
        shown: Math.min(card * 0.3, (right - shownX - card) / 6)
      }
    }
  }
}

/** With only one other there is height to spare: their bet stands under their stacks, and their cards get the width. */
function overTheBet(rows: Rows, top: number, high: number): TheirSeat {
  const { left, right, deck } = rows
  const width = right + left
  const size = Math.min(width * 0.12, (high - 2 * LINE - 6) / (STACKS + BETS))
  const bottom = top + high
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: left,
    floor: top + 3 + LINE + size * STACKS,
    stands: FOUR_WIDE
  }
  const bet = { ...stacks, floor: bottom - 1, stands: BET }
  const deckX = left + widthOf(stacks) + 6
  const cardsX = deckX + deck + 8
  const card = Math.min(
    width * 0.219,
    (high - 4) / CARD_HEIGHT,
    (right - cardsX) / 2.32
  )
  const word = {
    x: left,
    y: bet.floor - size * BETS - LINE + 2,
    width: cardsX - 6 - left,
    height: LINE - 2
  }
  return {
    name: { x: left, y: top + 3, width: cardsX - 6 - left, height: LINE },
    stacks,
    bet,
    word,
    won: wonHeap(bet),
    wonWord: word,
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: stacks.floor - deck * CARD_HEIGHT,
      step: 0
    },
    action: { ...word, y: word.y + LINE, height: bottom - word.y - LINE - 4 },
    handName: { inNameUpTo: cardsX },
    cards: {
      is: 'row',
      size: card,
      from: 'right',
      x: right,
      y: top + 3,
      width: right - cardsX,
      step: {
        open: card * 0.3,
        hidden: card * 0.14,
        shown: Math.min(card * 0.3, (right - cardsX - card) / 6)
      }
    }
  }
}
