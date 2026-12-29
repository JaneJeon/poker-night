// Which spot of its place a thing lies in. A chip that's there and the outline of one that's awaited ask the same function.
import { CHIP_HEIGHT, RISE } from '../draw/chip-shape.ts'
import type { Chips } from '../../engine.ts'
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
/** What decides where things lie besides the screen. */
export interface Around {
  /** Who has the deck. */
  dealer: string | null
  /** The deck is waiting to be dealt. Its loose top card keeps its own identity. */
  looseDeck?: number
  /** Where the chips in your fingers are. */
  fingers: (Point & { chips: Chips }) | null
  /** How far this card has been carried. */
  carried: Point | null
  /** Where a mouse parts one of your stacks: the chips from this level up stand a little apart. */
  parted: { kind: Kind; stack: number; from: number } | null
  /** Whether this very thing is lifted a little. */
  raised: boolean
}

export function spotOf(l: Layout, t: Thing, around: Around): Spot {
  const spot = t.is === 'chip' ? chipSpot(l, t, around) : cardSpot(l, t, around)
  const up = around.raised ? spot.width * RAISED[t.is] : 0
  return { ...spot, y: spot.y - up }
}
/** How high, for a thing 1 wide. */
const RAISED = { chip: 0.3, card: 0.16 }

type Lying = Pick<Chip, 'place' | 'kind' | 'spot'>
export function chipSpot(l: Layout, chip: Lying, around: Around): Spot {
  if (chip.place === 'case') return away(l, l.mine.stacks.size)
  if (chip.place === 'fingers') return inFingers(l, chip, around.fingers)
  const ground = chipGround(l, chip.place)
  if (!ground) return away(l, l.mine.stacks.size)
  if (ground.is === 'heap') return inHeap(ground, chip)
  const parted = chip.place === `stacks:${l.me}` && isParted(chip, around)
  return inStack(ground, chip, parted ? PARTED : 0)
}

function isParted({ kind, spot }: Lying, { parted }: Around) {
  return (
    parted?.kind === kind &&
    parted.stack === Math.floor(spot / HIGH) &&
    spot % HIGH >= parted.from
  )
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
const PARTED = 0.16 // the wider gap where a stack is parted
const BEHIND = 1.44 // how much further back the next row stands: a whole stack of ten

function inStack(g: StackGround, { kind, spot }: Lying, raised: number): Spot {
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  const row = Math.floor(stack / g.columns[kind])
  const column = firstColumn(g, kind) + (stack % g.columns[kind])
  const up = row * BEHIND + (level * RISE) / 100 + raised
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
  // A shallow paid pile can spread forty chips of one colour in its first layer.
  const perLayer = g.flat ? 40 : LAYER
  const flat = spot % perLayer
  const layer = Math.floor(spot / perLayer)
  const { turn, out } = SWIRL[kind]
  const angle = flat * GOLDEN + turn
  const far = 0.3 * Math.sqrt(flat + out) * Math.sqrt(LAYER / perLayer)
  const lower = g.flat || kind === 'white' ? 0 : 0.3 // blacks and reds lie on the whites
  const up =
    layer * (g.flat ? RISE / 100 : 0.2) +
    Math.max(0, 1.1 - far) * (g.flat ? 0.035 : 0.16) +
    lower
  const down = far * 0.52 * Math.sin(angle) * (g.spread?.y ?? 1)
  const height = CHIP_HEIGHT / 100
  return chipBox(
    g.x + g.size * (far * 1.15 * Math.cos(angle) * (g.spread?.x ?? 1) - 0.5),
    g.y + g.size * (down - up - height / 2),
    g.size,
    100 + Math.round(up * 60 + down * 10)
  )
}

/** Your fingers hold one stack, or everything that lay on the cloth, colour by colour. The hand is where the bottom chips are. */
function inFingers(l: Layout, { kind, spot }: Lying, hand: Around['fingers']) {
  const { size } = l.mine.stacks
  if (!hand) return away(l, size)
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  const columns = hand.chips.map(n => Math.ceil(n / HIGH))
  const total = columns.reduce((sum, n) => sum + n, 0)
  const kindAt = KINDS.indexOf(kind)
  const column = columns.slice(0, kindAt).reduce((sum, n) => sum + n, 0) + stack
  const step = size * (1 + GAP)
  const width = size + Math.max(0, total - 1) * step
  return chipBox(
    hand.x - width / 2 + column * step,
    hand.y - size * (CHIP_HEIGHT / 100 / 2 + (level * RISE) / 100),
    size,
    900 + KINDS.indexOf(kind) * HIGH + level
  )
}

type LyingCard = Pick<Card, 'place' | 'spot'>
export function cardSpot(l: Layout, card: LyingCard, around: Around): Spot {
  const g = cardGround(l, card.place, around.dealer)
  if (!g) return away(l, l.mine.open.size)
  const { carried } = around
  if (card.place === 'deck') {
    const loose = around.looseDeck === card.spot
    const thickness = card.spot * g.size * 0.004
    return {
      x: g.x + (loose ? (g.looseX ?? -g.size * 0.12) : 0) + (carried?.x ?? 0),
      y: g.y - thickness - (loose ? g.size * 0.1 : 0) + (carried?.y ?? 0),
      width: g.size,
      height: g.size * CARD_HEIGHT,
      z: (carried ? 900 : 210) + card.spot
    }
  }
  const along = at(card.place) === 'folded' ? 0 : card.spot * g.step
  // The open cards lie on the hidden ones.
  const over = at(card.place) === 'hidden' ? 300 : 310
  return {
    x: g.x + along + (carried?.x ?? 0),
    y: g.y + (carried?.y ?? 0),
    width: g.size,
    height: g.size * CARD_HEIGHT,
    z: (carried ? 900 : over) + card.spot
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
