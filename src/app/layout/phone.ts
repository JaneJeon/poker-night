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
const STACK = 1.45
const STOCK = 2.05 // a stack of ten with two rows of stocks behind
const BIDS = 1.75 // the tallest paid stack
const SHOWN = 2.56 // seven cards with their full corner signs exposed

export function phone({ width, height }: Screen, people: string[]): Layout {
  const [me, ...ids] = people
  const left = Math.round(width * 0.032)
  const right = width - left
  const deck = width * 0.08
  const buttonsHeight = Math.min(58, height * 0.086)
  const buttonsTop = height - 6 - buttonsHeight

  // Your own place is made from the bottom up, and the rows of the others from the top down. The heap has what's between them.
  const own = Math.min(width * 0.1245, height * 0.0735)
  const ownFloor = buttonsTop - 3
  const ownLine = ownFloor - own * STACK - LINE - 4
  const ownCard = Math.min(width * 0.214, height * 0.127)
  const cardsTop = ownLine - 2 - ownCard * CARD_HEIGHT
  const band = height * 0.125 // room for a stack of ten and the word over it
  const rows = { left, right, deck, top: STRIP, bottom: cardsTop - band }
  const others = theirSeats(ids, rows)

  // This ground belongs to you, regardless of how many others are seated.
  const betX = theirBetX(rows)
  const middle = rows.bottom
  const wordHeight = 20
  const bet: StackGround = {
    is: 'stacks',
    size: Math.min(
      width * 0.085,
      (cardsTop - 17 - middle - wordHeight) / STACK
    ),
    x: betX,
    floor: cardsTop - 17,
    stands: BET
  }
  const gap = width * 0.015
  const cloth = { ...bet, x: left, floor: cardsTop - 10, stands: CLOTH }
  const clothCountWidth = betX - cloth.x - gap
  const heapSize = width * 0.07
  // The common heap has its own ground, with room for its count to the right.
  const heapX = right - heapSize * 3.6
  const heapY = cardsTop - heapSize * 1.25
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
      x: cloth.x,
      y: middle + 8,
      width: clothCountWidth,
      height: wordHeight
    },
    word: {
      x: betX,
      y: middle,
      width: right - 50 - betX,
      height: wordHeight
    },
    handName: {
      x: left,
      y: cardsTop - ownCard * 0.16 - LINE - 3,
      width: betX - left - gap,
      height: LINE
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
    action: line(left + 90, ownLine),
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
      x: heapX,
      y: heapY,
      spread: { x: 0.75, y: 0.6 }
    },
    heapCount: {
      x: heapX,
      y: heapY - wordHeight / 2,
      width: right - heapX,
      height: wordHeight,
      at: 'beside'
    },
    buttons: {
      x: left,
      y: buttonsTop,
      width: right - left,
      height: buttonsHeight
    },
    strip: { x: left, y: 10, width: right - left, height: STRIP },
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
// A fixed outer column keeps the cards clear of the corner and of the deck.
const rightOfCards = ({ right, deck }: Rows) =>
  Math.min(right - deck - 8, right - 47)
const topOfDeck = (floor: number, deck: number) =>
  Math.max(52 + deck * 0.31, floor - deck * CARD_HEIGHT)
function theirBetX(rows: Rows) {
  const size = (rows.left + rows.right) * 0.071
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: rows.left,
    floor: 0,
    stands: FOUR_WIDE
  }
  const width = rows.left + rows.right
  const end = rows.left + widthOf(stacks)
  const usual = end + width * 0.046
  // Leave room for the rank of every open card and an edge of every back
  // in the last round, even on the narrowest phone.
  const card = sideCard(rows, (rows.bottom - rows.top) / 3)
  const betWidth = widthOf({ ...stacks, stands: BET })
  const enough = rightOfCards(rows) - card * 2.15 - betWidth - 5
  return Math.max(end + 4, Math.min(usual, enough))
}

function sideCard(rows: Rows, high: number) {
  const width = rows.left + rows.right
  const stocks = {
    is: 'stacks' as const,
    size: width * 0.071,
    x: rows.left,
    floor: 0,
    stands: FOUR_WIDE
  }
  const winnerRoom =
    rightOfCards(rows) - rows.left - widthOf(stocks) - (width <= 360 ? 58 : 52)
  return Math.min(
    width * 0.151,
    (high * 0.91) / CARD_HEIGHT,
    winnerRoom / SHOWN
  )
}

/** The fewer people there are, the more room each of them gets. */
function theirSeats(ids: string[], rows: Rows): Record<string, TheirSeat> {
  const high = (rows.bottom - rows.top) / Math.max(1, ids.length)
  const seat = ids.length > 2 ? besideTheBet : overTheBet
  return Object.fromEntries(
    ids.map((id, i) => [id, seat(rows, rows.top + i * high, high)])
  )
}

/** With three others everything stands side by side: stacks, bet, cards and deck. */
function besideTheBet(rows: Rows, top: number, high: number): TheirSeat {
  const { left, right, deck } = rows
  const width = right + left
  const air = high * 0.045
  const card = sideCard(rows, high)
  const bottom = top + high - air
  const nameY = bottom - card * CARD_HEIGHT
  const headingY = Math.min(nameY, top + 4)
  const stacks: StackGround = {
    is: 'stacks',
    size: width * 0.071,
    x: left,
    floor: bottom,
    stands: FOUR_WIDE
  }
  const bet = {
    ...stacks,
    x: theirBetX(rows),
    stands: BET
  }
  const deckX = right - deck
  const cardsRight = rightOfCards(rows)
  // The bet words occupy the gap before the card row.
  const cardsX = bet.x + widthOf(bet) + 5
  // When the seven cards turn up, the paid spot is empty and the fan can
  // spread to the left. The won heap stays in the gap on the owner's side.
  const shownX = cardsRight - card * SHOWN
  const wonLeft = stacks.x + widthOf(stacks) + 2
  const wonWidth = shownX - wonLeft - 2
  const won = wonHeap(bet)
  const spread = Math.max(
    0,
    Math.min(0.5, (wonWidth - won.size) / (3.7 * won.size))
  )
  const word = {
    x: bet.x,
    y: headingY,
    width: cardsX - 3 - bet.x,
    height: LINE
  }
  return {
    name: { x: left, y: headingY, width: bet.x - 3 - left, height: LINE },
    stacks,
    bet,
    word,
    // The name of their hand may stand over it, so what they won stands under the heap.
    won: {
      ...won,
      x: wonLeft + wonWidth / 2,
      y:
        width <= 360
          ? Math.min(nameY + LINE + 22, bottom - 25)
          : nameY + LINE + 22,
      spread: { x: spread, y: 0.5 }
    },
    wonWord: { x: wonLeft, y: bottom - 18, width: wonWidth, height: 20 },
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: topOfDeck(bottom, deck),
      step: 0
    },
    action: { ...word, width: right - bet.x },
    handName: { inNameUpTo: shownX },
    cards: {
      is: 'row',
      size: card,
      from: 'right',
      x: cardsRight,
      y: nameY,
      width: cardsRight - cardsX,
      step: {
        open: card * 0.3,
        hidden: card * 0.14,
        shown: Math.min(card * 0.3, (cardsRight - shownX - card) / 6)
      }
    }
  }
}

/** With one or two others there is height to spare: their bet stands under their stacks, and their cards get the width. */
function overTheBet(rows: Rows, top: number, high: number): TheirSeat {
  const { left, right, deck } = rows
  const width = right + left
  const size = Math.min(width * 0.105, (high - LINE - 6) / (STOCK + BIDS))
  const bottom = top + high
  const stacks: StackGround = {
    is: 'stacks',
    size,
    x: left,
    floor: top + 3 + LINE + size * STOCK,
    stands: FOUR_WIDE
  }
  const bet = { ...stacks, floor: bottom - 1, stands: BET }
  const deckX = right - deck
  const cardsRight = rightOfCards(rows)
  // In a deeper row the bet lies below the stocks. Its word has
  // ground beside it, so even their tallest stacks do not obscure it.
  const wordX = bet.x + widthOf(bet) + 4
  const cardsX = Math.max(
    left + widthOf(stacks) + 3,
    wordX + Math.min(80, width * 0.2)
  )
  const one = high === rows.bottom - rows.top
  const stackEnd = left + widthOf(stacks)
  const shownFrom = one
    ? left
    : Math.max(stackEnd + 4, wordX + (width <= 360 ? 57 : 54))
  const card = Math.min(
    width * 0.219,
    (high - 4) / CARD_HEIGHT,
    (cardsRight - cardsX) / 2.15,
    (cardsRight - shownFrom) / SHOWN
  )
  const shownX = cardsRight - card * SHOWN
  const won = one
    ? { ...wonHeap(bet), x: (stackEnd + cardsRight) / 2, y: stacks.floor - 24 }
    : wonHeap(bet)
  const word = {
    x: wordX,
    y: stacks.floor + 2,
    width: cardsX - 4 - wordX,
    height: LINE - 2
  }
  return {
    name: { x: left, y: top + 3, width: cardsX - 6 - left, height: LINE },
    stacks,
    bet,
    word,
    won,
    wonWord: one
      ? {
          x: stackEnd + 4,
          y: stacks.floor + 10,
          width: cardsRight - stackEnd - 4,
          height: LINE - 2
        }
      : { ...word, width: shownX - wordX - 3 },
    deck: {
      is: 'cards',
      size: deck,
      x: deckX,
      y: topOfDeck(stacks.floor, deck),
      step: 0
    },
    action: word,
    handName: { inNameUpTo: one ? cardsX : shownX },
    cards: {
      is: 'row',
      size: card,
      from: 'right',
      x: cardsRight,
      y: bottom - card * CARD_HEIGHT,
      width: cardsRight - cardsX,
      step: {
        open: card * 0.3,
        hidden: card * 0.14,
        shown: Math.min(card * 0.3, (cardsRight - shownX - card) / 6)
      }
    }
  }
}
