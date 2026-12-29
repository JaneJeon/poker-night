// Which spot of its place a thing lies in. A chip that's there and the outline of one that's awaited ask the same function.
import { CHIP_HEIGHT, RISE } from '../draw/chip-shape.ts'
import { at, whose, type CardPlace, type ChipPlace } from '../things/place.ts'
import {
  HIGH,
  KINDS,
  type Card,
  type Chip,
  type Kind,
  type Thing
} from '../things/thing.ts'
import {
  CARD_HEIGHT,
  type CardGround,
  type HeapGround,
  type Layout,
  type StackGround
} from './layout.ts'

export interface Spot {
  /** Its top left corner. */
  x: number
  y: number
  width: number
  height: number
  /** What has a higher one lies on top. */
  z: number
}
export interface Point {
  x: number
  y: number
}
/** What decides where things lie besides the screen: who has the deck, and where your hand is. */
export interface Around {
  dealer: string | null
  hand: Point | null
}

export const spotOf = (l: Layout, t: Thing, around: Around): Spot =>
  t.is === 'chip' ? chipSpot(l, t, around) : cardSpot(l, t, around)

type Lying = Pick<Chip, 'place' | 'kind' | 'spot'>
export function chipSpot(l: Layout, chip: Lying, { hand }: Around): Spot {
  if (chip.place === 'case') return away(l, l.mine.stacks.size)
  if (chip.place === 'fingers') return inFingers(l, chip, hand)
  const ground = chipGround(l, chip.place)
  if (!ground) return away(l, l.mine.stacks.size)
  return ground.is === 'heap' ? inHeap(ground, chip) : inStack(ground, chip)
}

function chipGround(l: Layout, place: ChipPlace) {
  if (place === 'heap') return l.heap
  if (place === 'cloth') return l.mine.cloth
  const seat = l.seats[whose(place)]
  const kind = at(place)
  return kind === 'stacks' || kind === 'bet' || kind === 'won'
    ? seat?.[kind]
    : undefined
}

const chipBox = (x: number, y: number, size: number, z: number): Spot => {
  return { x, y, width: size, height: (size * CHIP_HEIGHT) / 100, z }
}
/** Off the table, over its far edge. */
const away = (l: Layout, size: number) =>
  chipBox(l.width / 2 - size / 2, -2 * size, size, 0)

const GAP = 0.05 // between two columns, for a chip 1 wide
const BEHIND = 1.44 // how much further back the next row stands: a whole stack of ten

function inStack(g: StackGround, { kind, spot }: Lying): Spot {
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  const row = Math.floor(stack / g.columns[kind])
  const column = firstColumn(g, kind) + (stack % g.columns[kind])
  const up = row * BEHIND + (level * RISE) / 100
  return chipBox(
    g.x + column * g.size * (1 + GAP),
    g.floor - g.size * (CHIP_HEIGHT / 100 + up),
    g.size,
    200 - row * 20 + level
  )
}
function firstColumn(g: StackGround, kind: Kind) {
  const before = KINDS.slice(0, KINDS.indexOf(kind))
  return before.reduce((sum, k) => sum + g.columns[k], 0)
}

const LAYER = 28 // so many chips of a colour lie flat on the cloth before the next ones lie on them
const GOLDEN = 2.39996 // the angle between two seeds of a sunflower: it spreads any number of them evenly
const SWIRL: Record<Kind, { turn: number; out: number }> = {
  black: { turn: 2.6, out: 0.5 },
  red: { turn: 1.1, out: 1.4 },
  white: { turn: 0.4, out: 0.15 }
}
/** Pushed together, higher in the middle. Every spot is fixed, so when more come in, nothing that lies there moves. */
function inHeap(g: HeapGround, { kind, spot }: Lying): Spot {
  const flat = spot % LAYER
  const layer = Math.floor(spot / LAYER)
  const { turn, out } = SWIRL[kind]
  const angle = flat * GOLDEN + turn
  const far = 0.3 * Math.sqrt(flat + out)
  const lower = kind === 'white' ? 0 : 0.3 // blacks and reds lie on the whites
  const up = layer * 0.2 + Math.max(0, 1.1 - far) * 0.16 + lower
  const down = far * 0.52 * Math.sin(angle)
  const height = CHIP_HEIGHT / 100
  return chipBox(
    g.x + g.size * (far * 1.15 * Math.cos(angle) - 0.5),
    g.y + g.size * (down - up - height / 2),
    g.size,
    100 + Math.round(up * 60 + down * 10)
  )
}

/** Your fingers hold one stack, or everything that lay on the cloth, colour by colour. The hand is where the bottom chips are. */
function inFingers(l: Layout, { kind, spot }: Lying, hand: Point | null) {
  const { size } = l.mine.stacks
  if (!hand) return away(l, size)
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  return chipBox(
    hand.x + size * (stack - 0.5),
    hand.y - size * (CHIP_HEIGHT / 100 / 2 + (level * RISE) / 100),
    size,
    900 + KINDS.indexOf(kind) * HIGH + level
  )
}

type LyingCard = Pick<Card, 'place' | 'spot'>
export function cardSpot(l: Layout, card: LyingCard, { dealer }: Around): Spot {
  const g = cardGround(l, card.place, dealer)
  if (!g) return away(l, l.mine.open.size)
  const squared = at(card.place) === 'folded' ? 0 : card.spot * g.step
  return {
    x: g.x + squared,
    y: g.y,
    width: g.size,
    height: g.size * CARD_HEIGHT,
    z: (at(card.place) === 'hidden' ? 300 : 310) + card.spot // the open ones lie on the hidden ones
  }
}
function cardGround(
  l: Layout,
  place: CardPlace,
  dealer: string | null
): CardGround | undefined {
  if (place === 'deck') return l.seats[dealer ?? l.me]?.deck
  if (place === 'spots') return l.mine.open
  const seat = l.seats[whose(place)]
  switch (at(place)) {
    case 'hand':
      return seat?.hand
    case 'hidden':
      return seat?.hidden
    default:
      return seat?.open // folded cards lie squared where the open ones began
  }
}
