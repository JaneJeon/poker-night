import type { CardGround, Seat } from './layout.ts'

export const PHONE_WIDTH = 440
export const MARGIN = 14
const OTHER_HAS = { black: 1, red: 1, white: 2 }
const OTHER_BETS = { black: 1, red: 1, white: 1 }

/** Fixed places within the row, with cards, chips and a paid bet never placed over the labels. Fewer people get larger rows. */
export function phoneRow(
  width: number,
  top: number,
  s: number,
  people: number,
  compact: boolean
): Seat {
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
    : (PHONE_WIDTH * s - margin - deckX - deckGap - 2 * card) / 6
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
      width: compact ? deckX - stacksX - 5 * s : nameWidth,
      height: (roomy ? 22 : 17) * s
    },
    count: {
      x: stacksX,
      y: roomy ? floor + 1 * s : top + 84 * s,
      width: (compact ? 48 : 88) * s,
      height: (roomy ? 22 : 16) * s
    },
    ...(compact
      ? {
          tags: {
            x: stacksX + 52 * s,
            y: top + 84 * s,
            width: deckX - stacksX - 57 * s,
            height: 16 * s
          }
        }
      : {}),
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
      y: alone ? top + 148 * s : top + (roomy ? 2 : compact ? 17 : 8) * s,
      step: 0,
      ...(!roomy ? { looseX: 0 } : {})
    },
    hand: cards(cardsX + 3 * step),
    open: cards(cardsX + 3 * step),
    hidden: cards(cardsX)
  }
}
