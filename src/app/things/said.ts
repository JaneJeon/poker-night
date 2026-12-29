// What the table says: the view one person gets from the server (or from the rules inside the page), and where that puts everything.
import {
  exact,
  NONE,
  plus,
  splitBets,
  worth,
  type Chips,
  type view
} from '../../engine.ts'
import type { StackLayout } from '../../stack-layout.ts'
import type { Act } from './moves.ts'
import { whose, type CardPlace, type ChipPlace } from './place.ts'
import { chipsIn, count, isCard, type Card, type Things } from './thing.ts'

type View = ReturnType<typeof view>
type HandSeen = NonNullable<View['hand']>
interface Seat extends Omit<HandSeen['seats'][number], 'down'> {
  /** Null for somebody else's hidden cards. In your own, null is a card that was dealt to another browser of yours. */
  down: (number | null)[] | null
}
type Person = Omit<View['players'][number], 'columns' | 'columnReset'> & {
  columns?: StackLayout
  columnReset?: number[]
}
export interface Said extends Omit<View, 'hand' | 'players' | 'stackSources'> {
  players: Person[]
  stackSources?: true
  roomRevision?: number
  returnAway?: Record<string, number>
  returnObservedAt?: number
  stackGeneration?: number
  hand: (Omit<HandSeen, 'seats'> & { seats: Seat[] }) | null
  me: string | null
  /** The current occupant’s own accepted exchange count. */
  exchangeSeq?: number
  /** Whether you may deal now. */
  deal: boolean
  /** A new hand cannot yet collect its antes. */
  dealBlocked?: 'change'
  /** Practice lets its player start the hand even when a bot has the deck. */
  dealBlockedFor?: string
  /** Who the others may go on without, and in how many milliseconds. */
  skipIn: Record<string, number>
}
export type HandSaid = NonNullable<Said['hand']>
export type SeatSaid = HandSaid['seats'][number]

export const personOf = (t: Said, id: string) =>
  t.players.find(p => p.id === id)
export const seatOf = (t: Said, id: string | null) =>
  t.hand?.seats.find(s => s.id === id)
/** Between two hands nothing is being played for. */
export const between = (t: Said) => !t.hand || !!t.hand.over
export const dealNeedsChange = (t: Said) =>
  between(t) && t.dealBlocked === 'change'
export const canDealFromView = (t: Said) => t.deal && !dealNeedsChange(t)

export const isYourTurn = (t: Said) =>
  !between(t) && t.hand!.street > 0 && t.hand!.turn === t.me

/** What is still in one person's won heap. Older room records may already have moved some of those chips. */
export function wonBy(t: Said, who: string): Chips {
  const over = t.hand?.over
  const got = over?.got[who]
  const has = personOf(t, who)?.has
  return got &&
    has &&
    !over?.stacked?.includes(who) &&
    got.every((n, i) => n <= has[i])
    ? got
    : NONE
}

/** The chips on each bet spot, and what's left of the pile: the heap. */
function pile(h: HandSaid, things: Things): Map<ChipPlace, Chips> {
  const out = new Map<ChipPlace, Chips>()
  let heap = h.pot
  for (const s of h.seats) {
    if (!s.bet || h.over) continue
    // Prefer the paid mix. After change, count out that same bet from the chips still available.
    const fits = (c: Chips) =>
      worth(c) === s.bet && c.every((n, i) => n >= 0 && n <= heap[i])
    const chips =
      [s.put, count(chipsIn(things, `bet:${s.id}`))].find(fits) ??
      exact(heap, s.bet)
    if (!chips) continue
    out.set(`bet:${s.id}`, chips)
    heap = plus(heap, chips, -1)
  }
  return out.set('heap', heap)
}

/** The paid spots visible in a view, using the same allocation as the old reader.
 * An incomplete old view cannot establish a historical movement. */
export function visiblePaid(h: HandSaid) {
  const places = pile(h, [])
  const complete = h.seats.every(s => !s.bet || places.has(`bet:${s.id}`))
  return { places, complete }
}

/** The bets of this round, as far as the table alone can say. */
export function betsOf(t: Said): Map<ChipPlace, Chips> {
  const h = t.hand
  if (!h) return new Map()
  if (h.over) return new Map([['heap', h.pot]])
  const paid = splitBets(h)
  const places = new Map<ChipPlace, Chips>()
  for (const s of h.seats)
    if (paid.side[s.id]) places.set(`bet:${s.id}`, paid.side[s.id])
  return places.set('heap', paid.left)
}

/** How many chips of each colour lie in each place. Your own unsaid chips count as in your stacks, for that's what the others know. */
export function chipsSaid(
  t: Said,
  things: Things,
  act: Act
): Map<ChipPlace, Chips> {
  const h = t.hand
  // A complete view establishes the paid allocation used by both playback
  // and drawing. Only an incomplete old view needs the existing chips as a
  // fallback when drawing its current state.
  const visible = h && visiblePaid(h)
  const out = h
    ? visible?.complete
      ? visible.places
      : act === 'exchange'
        ? betsOf(t)
        : pile(h, things)
    : new Map<ChipPlace, Chips>([['heap', NONE]])
  for (const p of t.players) {
    // Collection is a room act: every screen agrees on whether the winnings are still in a heap.
    const heap = act === 'tidy' ? NONE : wonBy(t, p.id)
    out.set(`won:${p.id}`, heap)
    out.set(`stacks:${p.id}`, plus(p.has, heap, -1))
  }
  return out
}

export interface CardSaid {
  place: CardPlace
  spot: number
  face: number | null
  up: boolean
}
/** Whether a place is this person's. The spots are always yours. */
export const isAt = (id: string, me: string | null) => (c: Card) =>
  whose(c.place) === id || (c.place === 'spots' && id === me)

/** Every card that isn't in the deck, person by person. */
export function cardsSaid(t: Said, things: Things): Map<string, CardSaid[]> {
  const h = t.hand
  if (!h) return new Map()
  const cards = things.filter(isCard)
  return new Map(
    h.seats.map(s => {
      const lying = cards.filter(isAt(s.id, t.me)).length
      return [s.id, s.folded ? folded(s, lying) : inPlay(h, s)]
    })
  )
}

/** Of somebody else's folded cards nothing is told, not even how many. They're the ones that lay there. */
function folded(s: SeatSaid, lying: number): CardSaid[] {
  const faces = s.down
    ? [...s.up, ...s.down]
    : Array<null>(lying || 4).fill(null)
  return faces.map((face, spot) => {
    return { place: `folded:${s.id}`, spot, face, up: false }
  })
}

function inPlay(h: HandSaid, s: SeatSaid): CardSaid[] {
  const down = s.down ?? Array<null>(s.hidden).fill(null)
  const shown = h.faceUp || !!h.over?.shown.includes(s.id)
  const lay = (
    place: CardPlace,
    faces: (number | null)[],
    up: boolean
  ): CardSaid[] => faces.map((face, spot) => ({ place, spot, face, up }))
  if (!s.ready) return lay(`hand:${s.id}`, down, false)
  return [
    ...lay(`open:${s.id}`, s.up, true),
    ...lay(`hidden:${s.id}`, down, shown)
  ]
}
