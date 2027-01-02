// Which spot of its place a thing lies in. A chip that's there and the outline of one that's awaited ask the same function.
import { CHIP_HEIGHT, RISE } from '../draw/chip-shape.ts'
import { textWidth } from './text.ts'
import { returnOffset } from './return-pile.ts'
import type { Chips } from '../../engine.ts'
import { at, whose, type ChipPlace } from '../things/place.ts'
import {
  HIGH,
  KINDS,
  worthOf,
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
  type RowGround,
  type StackGround,
  type Stand
} from './layout.ts'

export interface Spot {
  /** Its top left corner before its own turn. */
  x: number
  y: number
  width: number
  height: number
  /** What has a higher one lies on top. */
  z: number
  /** A returned card's turn about its own centre. */
  turn?: number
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
  fingers: (Point & { chips: Chips; together?: Chips }) | null
  /** How far this card has been carried. */
  carried: Point | null
  /** Where a mouse parts one of your stacks: the chips from this level up stand a little apart. */
  parted: { kind: Kind; stack: number; from: number } | null
  /** How many cards the person this one belongs to has, and whether the hidden ones are turned over. */
  row: { open: number; hidden: number; shown: boolean; paid?: boolean }
  /** Whether this very thing is lifted a little. */
  raised: boolean
}
/** Nothing is going on. */
export const AT_REST: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  row: { open: 0, hidden: 0, shown: false },
  raised: false
}

export function spotOf(l: Layout, t: Thing, around: Around): Spot {
  const spot = t.is === 'chip' ? chipSpot(l, t, around) : cardSpot(l, t, around)
  if (!around.raised) return spot
  const isTheirs = t.is === 'card' && !!l.others[whose(t.place)]
  // Your stacks reach the line with your name on an upright phone.
  const atHome = l.bigLetters && t.place === `stacks:${l.me}`
  const up = t.is === 'chip' ? (atHome ? 0.11 : 0.3) : isTheirs ? 0.06 : 0.16
  return { ...spot, y: spot.y - spot.width * up }
}

type Lying = Pick<Chip, 'place' | 'kind' | 'spot'>
export function chipSpot(l: Layout, chip: Lying, around: Around): Spot {
  if (chip.place === 'case') return away(l, l.mine.stacks.size)
  if (chip.place === 'fingers') return inFingers(l, chip, around.fingers)
  if (chip.place === 'cloth' && around.fingers?.together) {
    const offset = around.fingers.together[KINDS.indexOf(chip.kind)]
    return inFingers(l, { ...chip, spot: chip.spot + offset }, around.fingers)
  }
  if (chip.place === 'cloth') return inStack(l.mine.cloth, chip, 0)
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

const GAP = 0.03 // between two columns, for a chip 1 wide
const PARTED = 0.16 // the wider gap where a stack is parted
const BEHIND = 0.3 // how much further back the next row stands

function inStack(g: StackGround, { kind, spot }: Lying, raised: number): Spot {
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  const [column, row] = standOf(g.stands[kind], stack)
  const up = row * BEHIND + (level * RISE) / 100 + raised
  return chipBox(
    g.x + column * g.size * (1 + GAP),
    g.floor - g.size * (CHIP_HEIGHT / 100 + up),
    g.size,
    // What stands further to the right lies over what it touches.
    200 - row * 40 + Math.round(column * 4) * 2 + level
  )
}
/** More stacks than there are stands go on behind the last one. */
function standOf(stands: readonly Stand[], stack: number): Stand {
  const last = stands.length - 1
  if (stack <= last) return stands[stack]
  const [column, row] = stands[last]
  return [column, row + stack - last]
}
/** How wide a ground is, from the first front stack to the last. */
export function widthOf({ size, stands }: StackGround): number {
  const front = Object.values(stands)
    .flat()
    .filter(([, row]) => row === 0)
  const last = Math.max(...front.map(([column]) => column))
  return size * (1 + last * (1 + GAP))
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
  const down = far * 0.52 * Math.sin(angle) * (g.spread?.y ?? 1)
  const height = CHIP_HEIGHT / 100
  return chipBox(
    g.x + g.size * (far * 1.15 * Math.cos(angle) * (g.spread?.x ?? 1) - 0.5),
    g.y + g.size * (down - up - height / 2),
    g.size,
    100 + Math.round(up * 60 + down * 10)
  )
}

/** A count sits beside its pile unless a payment needs that space. */
export const COUNT = 0.83 // how high a number is in its line
export function besideHeap(l: Layout, pile: Chip[], hand: Around['fingers']) {
  const { heap, heapCount: box } = l
  const spots = pile.map(c => inHeap(heap, c))
  const right = Math.max(heap.x, ...spots.map(s => s.x + s.width))
  const top = Math.min(...spots.map(s => s.y))
  const bottom = Math.max(...spots.map(s => s.y + s.height))
  const width = textWidth(String(worthOf(pile)), box.height * COUNT)
  const x = right + heap.size * 0.12
  const y = (top + bottom - box.height) / 2
  if (box.at === 'below')
    return { x: box.x + (box.width - width) / 2, y: box.y, room: width }
  if (hand) {
    // The grip is fixed. Only the count can yield when their paths cross.
    const span = inHand(l, hand)
    if (x + width + 3 > span.left && x < span.right + 3) {
      const beyond = span.right + 4
      if (beyond + width <= l.width - 4) return { x: beyond, y, room: width }
      const left = Math.min(...spots.map(s => s.x))
      if (span.left >= left) return { x: left - width - 4, y, room: width }
      return {
        x: heap.x - width / 2,
        y: Math.min(top, hand.y - l.mine.stacks.size) - box.height - 3,
        room: width
      }
    }
  }
  return { x, y, room: box.x + box.width - x }
}

/** Keep the stack actually picked up over the grip when laid-out chips join it. */
function inHand(l: Layout, hand: NonNullable<Around['fingers']>) {
  const { size } = l.mine.stacks
  const columns = hand.chips.map(n => Math.ceil(n / HIGH))
  const total = columns.reduce((sum, n) => sum + n, 0)
  const step = Math.min(
    size * (1 + GAP),
    (l.width - size) / Math.max(1, total - 1)
  )
  const width = size + Math.max(0, total - 1) * step
  const picked = hand.together
  const index = picked?.findIndex(n => n > 0) ?? -1
  const single =
    picked &&
    index >= 0 &&
    picked.filter(n => n > 0).length === 1 &&
    picked[index] <= HIGH
  const anchor = single
    ? size / 2 + columns.slice(0, index).reduce((sum, n) => sum + n, 0) * step
    : width / 2
  const left = Math.max(0, Math.min(l.width - width, hand.x - anchor))
  return { columns, step, left, right: left + width }
}

function inFingers(l: Layout, { kind, spot }: Lying, hand: Around['fingers']) {
  const { size } = l.mine.stacks
  if (!hand) return away(l, size)
  const { columns, step, left } = inHand(l, hand)
  const stack = Math.floor(spot / HIGH)
  const level = spot % HIGH
  const kindAt = KINDS.indexOf(kind)
  const column = columns.slice(0, kindAt).reduce((sum, n) => sum + n, 0) + stack
  return chipBox(
    left + column * step,
    hand.y - size * (CHIP_HEIGHT / 100 / 2 + (level * RISE) / 100),
    size,
    900 + KINDS.indexOf(kind) * HIGH + level
  )
}

type LyingCard = Pick<Card, 'place' | 'spot'>
export function cardSpot(l: Layout, card: LyingCard, around: Around): Spot {
  const spot = cardLies(l, card, around)
  const { carried } = around
  if (!carried) return spot
  return {
    ...spot,
    x: spot.x + carried.x,
    y: spot.y + carried.y,
    z: 900 + card.spot
  }
}
const cardBox = (x: number, y: number, size: number, z: number): Spot => {
  return { x, y, width: size, height: size * CARD_HEIGHT, z }
}

function cardLies(l: Layout, card: LyingCard, around: Around): Spot {
  if (card.place === 'deck') return inDeck(l, card.spot, around)
  if (card.place === 'return') return inReturnPile(l, card.spot)
  if (card.place === 'spots') return inRow(l.mine.open, card.spot, 310)
  const theirs = l.others[whose(card.place)]
  if (theirs) return inTheirRow(theirs.cards, card, around.row)
  if (whose(card.place) !== l.me) return away(l, l.mine.open.size)
  switch (at(card.place)) {
    case 'hand':
      return inRow(l.mine.hand, card.spot, 300)
    case 'hidden':
      return inRow(l.mine.hidden, HIDDEN[card.spot], 300)
    case 'folded':
      return inRow(l.mine.open, 0, 310 + card.spot)
    default:
      return inRow(l.mine.open, card.spot, 310) // the open cards lie on the hidden ones
  }
}
const inRow = (g: CardGround, place: number, z: number) =>
  cardBox(g.x + place * g.step, g.y, g.size, z + place)
/** Your hidden cards end at the right edge from the start, so the place on the left is for the one that comes last. */
const HIDDEN = [1, 2, 0]

function inDeck(l: Layout, spot: number, around: Around): Spot {
  const g = l.seats[around.dealer ?? l.me]?.deck ?? l.mine.deck
  const isLoose = around.looseDeck === spot
  const aside = isLoose ? g.size * 0.12 : 0
  const up = spot * g.size * 0.004 + (isLoose ? g.size * 0.1 : 0)
  return cardBox(g.x - aside, g.y - up, g.size, 210 + spot)
}

/** Between hands the cloth is clear. Let the returned backs lie crosswise
 * near its middle, slightly astray and apart from the deck at any seat. */
function inReturnPile(l: Layout, spot: number): Spot {
  const size = l.mine.deck.size
  const centreY =
    l.width > l.height && l.height > 520
      ? l.heap.y + size * 0.2
      : Math.max(l.height * 0.44, l.mine.open.y - size * CARD_HEIGHT)
  const { x, y, turn } = returnOffset(spot, size)
  return {
    ...cardBox(
      l.width / 2 - size / 2 + x,
      centreY - (size * CARD_HEIGHT) / 2 + y,
      size,
      220 + spot
    ),
    turn
  }
}

/** Hidden cards and then open ones. Folded ones lie squared. */
function inTheirRow(g: RowGround, card: LyingCard, row: Around['row']): Spot {
  const place = at(card.place)
  const room = Math.max(0, g.width - g.size)
  const opens = Math.max(0, row.open - 1)
  const backs = row.open ? row.hidden : Math.max(0, row.hidden - 1)
  // First leave enough of each face to read its corner. Give the remaining
  // space to the backs, then use any extra room to spread the faces farther.
  const rank = Math.min(g.step.open, g.size * 0.26)
  const backRoom = Math.max(0, room - opens * rank)
  // A face-up all-in hand can still have paid chips beside it. Spread to
  // the extra ground only after those chips have left for the common heap.
  const shownStep = row.paid
    ? Math.min(g.step.shown, room / Math.max(1, opens + backs))
    : g.step.shown
  const hiddenStep = row.shown
    ? shownStep
    : Math.min(g.step.hidden, backRoom / Math.max(1, backs))
  const openStep = row.shown
    ? shownStep
    : Math.min(
        g.step.open,
        Math.max(0, room - backs * hiddenStep) / Math.max(1, opens)
      )
  /** How far a card is from the first one. */
  const along = (hidden: number, open: number) =>
    Math.max(0, hidden * hiddenStep + open * openStep)
  const whole = row.open
    ? along(row.hidden, row.open - 1)
    : along(row.hidden - 1, 0)
  const folded = place === 'folded'
  const span = g.size + (folded ? 0 : whole)
  const first =
    g.from === 'left' ? g.x : g.from === 'center' ? g.x - span / 2 : g.x - span
  if (folded) return cardBox(first, g.y, g.size, 310 + card.spot)
  return place === 'open'
    ? cardBox(
        first + along(row.hidden, card.spot),
        g.y,
        g.size,
        310 + card.spot
      )
    : cardBox(first + along(card.spot, 0), g.y, g.size, 300 + card.spot)
}
