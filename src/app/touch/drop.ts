// Letting go: what you hold lands in the place it's over, and if that says something, it's said.
import type { Layout } from '../layout/layout.ts'
import { cardSpot, type Spot } from '../layout/spot.ts'
import { inside, placeUnder } from '../layout/under.ts'
import { aroundOf } from '../state/around.ts'
import { act } from '../talk/talk.ts'
import type { TableState } from '../state/state.ts'
import type { PlayedTable } from '../state/play.ts'
import {
  bet,
  freeSpots,
  handOver,
  layOut,
  letGo,
  moveCard
} from '../things/hand.ts'
import type { ChipPlace } from '../things/place.ts'
import { seatOf } from '../things/said.ts'
import { isCard, type Card } from '../things/thing.ts'
import { clothTurn, fromWon, heldAt } from '../state/grip.ts'
import { exchangeOf, offeredAt } from '../state/target.ts'
import { offerAt } from '../things/offers.ts'
import type { Reason } from '../things/limits.ts'
import type { Hands } from './touch.ts'
import { deckToDeal } from './target.ts'

const SETTLES = 130 // onto its spot, right under your hand
const GOES_OVER = 240 // after a tap
const GOES_BACK = 260

/** Nothing is in your hand any more. */
const LET_GO = { hand: null, target: null }

export function dropChips(hands: Hands, place = placeOf(hands)) {
  const { table, say } = hands
  const state = table.store.getState()
  const { things, table: said, hand, target } = state
  const me = said!.me!
  const won = fromWon(hand)
  const settles = hand?.moved ? SETTLES : GOES_OVER
  // A drag needs an offer it actually reached; a tap has a single explicit reversible destination.
  const offered = place && (!hand?.moved || target?.place === place)
  if (!offered) return returnChips(hands)
  const offer = offeredAt(state, place)
  switch (offer.does) {
    case 'lay out':
      return table.move(layOut(things), settles, { ...LET_GO })
    case 'home':
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO })
    case 'nothing':
      return returnChips(hands, offer.why, true)
  }
  if (offer.does === 'bet') {
    table.move(bet(things, me), SETTLES, { ...LET_GO, said: true })
    say(act(said!, offer.move))
  }
  if (offer.does === 'exchange') {
    const says = exchangeOf(offer, won)
    table.release(says)
    say(says)
  }
  if (offer.does === 'lend') {
    const given = handOver(things, `stacks:${offer.to}`)
    table.move(given, SETTLES, { ...LET_GO, said: true })
    say({ t: 'lend', to: offer.to, c: offer.chips, fromWon: won })
  }
}

/** A failed drop or cancellation returns what you picked up to its source, if it can still lie there. */
export function returnChips(
  { table }: Hands,
  why: Reason | null = null,
  silent = false
) {
  const { hand, things, table: said } = table.store.getState()
  if (!said?.me) return table.store.setState({ ...LET_GO })
  const fromCloth =
    hand?.grip.is === 'cloth' &&
    clothTurn(hand.grip, said) &&
    offerAt('cloth', said, things).does === 'lay out'
  const returned = fromCloth ? layOut(things) : letGo(things, said.me)
  table.move(returned, GOES_BACK, { ...LET_GO, why }, [], silent)
}

/** The place the chips are over, not the fingertip. */
function placeOf({ table, layout }: Hands): ChipPlace | null {
  const { hand, table: said } = table.store.getState()
  return hand && placeUnder(layout(), heldAt(hand), !!said?.options)
}

const heldCard = (s: TableState): Card | undefined => {
  const { hand } = s
  return s.things
    .filter(isCard)
    .find(c => hand?.grip.is === 'card' && c.id === hand.grip.id)
}
/** Its own place in the hand: where the rules dealt it. */
const ownPlace = (s: TableState, card: Card) =>
  seatOf(s.table!, s.table!.me)!.down!.indexOf(card.face)

/** A tap brings a card to the first free spot, or back. */
export function tapCard({ table }: Hands) {
  const s = table.store.getState()
  const card = heldCard(s)
  if (!card) return
  toggleCard(table, card.id)
}

/** A card can be chosen or returned before it is said, whether selected by touch or by its key. */
export function toggleCard(table: PlayedTable, id: string): boolean {
  const s = table.store.getState()
  const me = s.table?.me
  const card = s.things.filter(isCard).find(c => c.id === id)
  const seat = s.table && seatOf(s.table, me ?? null)
  if (
    !me ||
    !card ||
    !seat ||
    seat.ready ||
    seat.folded ||
    s.quiet ||
    s.trips.get(id)?.covered
  )
    return false
  if (card.place !== 'spots' && card.place !== `hand:${me}`) return false
  const [spot] = freeSpots(s.things)
  const out = card.place !== 'spots' && spot !== undefined
  if (card.place !== 'spots' && !out) {
    table.move(s.things, 0, { ...LET_GO })
    return false
  }
  putCard({ table }, s, card, out ? spot : null, GOES_BACK)
  return true
}
/** A card lands in the spot it's over, if that's free, and otherwise goes back to its own place. */
export function dropCard({ table, layout }: Hands) {
  const s = table.store.getState()
  const card = heldCard(s)
  if (!card) return
  const l = layout()
  const held = cardSpot(l, card, aroundOf(s, card))
  const middle = middleOf(held)
  const own = card.place === 'spots' ? [card.spot] : []
  const near = [...freeSpots(s.things), ...own]
    .map(spot => {
      const there = cardSpot(l, { place: 'spots', spot }, aroundOf(s, null))
      const { x, y } = middleOf(there)
      return { spot, far: Math.hypot(x - middle.x, y - middle.y) }
    })
    .filter(({ far }) => far < held.width * 0.7)
    .sort((a, b) => a.far - b.far)[0]
  putCard(
    { table },
    s,
    card,
    near?.spot ?? null,
    near ? SETTLES : GOES_BACK,
    !near && card.place !== 'spots'
  )
}
/** The loose card deals when tapped or laid clear of the deck. Its centre, not the point of grip, determines where it lands. */
export function dropDeck({ table, layout, say }: Hands, cancelled = false) {
  const s = table.store.getState()
  const hand = s.hand
  if (hand?.grip.is !== 'deck') return
  const { id } = hand.grip
  const card = deckToDeal(s)
  if (
    !cancelled &&
    card?.id === id &&
    (!hand.moved || !backOnDeck(s, card, layout()))
  )
    say({ t: 'deal' })
  // If someone else already dealt this card, leave its trip alone.
  const { things, trips } = table.store.getState()
  if (things.some(t => t.id === id && t.place === 'deck') && !trips.has(id))
    table.move(things, GOES_BACK, { ...LET_GO }, [id], true)
  else table.store.setState({ ...LET_GO })
}

const middleOf = ({ x, y, width, height }: Spot) => ({
  x: x + width / 2,
  y: y + height / 2
})
function backOnDeck(s: TableState, card: Card, l: Layout) {
  const held = cardSpot(l, card, aroundOf(s, card))
  const home = cardSpot(l, card, aroundOf(s, null))
  // Leave the same forgiving 12px edge as the room table.
  return inside(middleOf(held), home, 12)
}
function putCard(
  { table }: Pick<Hands, 'table'>,
  s: TableState,
  card: Card,
  spot: number | null,
  ms: number,
  silent = false
) {
  const things =
    spot === null
      ? moveCard(s.things, card.id, `hand:${s.table!.me!}`, ownPlace(s, card))
      : moveCard(s.things, card.id, 'spots', spot)
  table.move(things, ms, { ...LET_GO }, [card.id], silent)
}
