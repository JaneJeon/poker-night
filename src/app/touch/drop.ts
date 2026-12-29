// Letting go: what you hold lands in the place it's over, and if that says something, it's said.
import { cardSpot } from '../layout/spot.ts'
import { placeUnder } from '../layout/under.ts'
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
import { stackSource, unsaidChips } from '../things/stack-places.ts'
import { quoteWithRecipient } from '../things/exchange-stacks.ts'
import { seatOf } from '../things/said.ts'
import { chipsIn, isCard, type Card } from '../things/thing.ts'
import { fromWon, heldAt } from '../state/grip.ts'
import { offeredAt } from '../state/target.ts'
import { exchangeRequest, type Offer } from '../things/offers.ts'
import type { Hands } from './touch.ts'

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
  const source = won !== undefined ? { fromWon: won } : {}
  const settles = hand?.moved ? SETTLES : GOES_OVER
  // A drag needs an offer it actually reached; a tap has a single explicit reversible destination.
  const offered = place && (!hand?.moved || target?.place === place)
  const offer: Offer = offered ? offeredAt(state, place) : { does: 'home' }
  switch (offer.does) {
    case 'lay out':
      return table.move(layOut(things), settles, { ...LET_GO })
    case 'home':
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO })
    case 'nothing': {
      const why = offer.does === 'nothing' ? offer.why : null
      if (why?.why === 'unmatchable raise' && hand?.grip.is === 'cloth')
        // A refused commitment returns an already laid payment to the cloth.
        // Its amount stays editable and the middle of the table still says why.
        return table.move(
          layOut(things),
          GOES_BACK,
          { ...LET_GO, why: null },
          [],
          true
        )
      return table.move(
        letGo(things, me),
        GOES_BACK,
        { ...LET_GO, why },
        [],
        true
      )
    }
  }
  if (offer.does === 'bet') {
    const payment = stackSource(said!, unsaidChips(things), offer.chips)
    if (payment === null)
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO }, [], true)
    table.move(bet(things, me), SETTLES, { ...LET_GO, said: true })
    const move = offer.move
    say(
      act(
        said!,
        payment && (move.k === 'raise' || move.k === 'call')
          ? { ...move, source: payment }
          : move
      )
    )
  }
  if (offer.does === 'exchange') {
    const quote = quoteWithRecipient(
      state,
      exchangeRequest(offer, won !== undefined)
    )
    table.releaseExchange(quote)
    say(quote)
  }
  if (offer.does === 'lend') {
    const selection = stackSource(
      said!,
      chipsIn(things, 'fingers'),
      offer.chips,
      won !== undefined
    )
    if (selection === null)
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO }, [], true)
    const given = handOver(things, `stacks:${offer.to}`)
    table.move(given, SETTLES, { ...LET_GO, said: true })
    say({
      t: 'lend',
      to: offer.to,
      c: offer.chips,
      ...source,
      ...(selection ? { source: selection } : {})
    })
  }
}

/** The place the chips are over, not the fingertip. */
function placeOf({ table, layout }: Hands): ChipPlace | null {
  const { hand } = table.store.getState()
  return hand && placeUnder(layout(), heldAt(hand))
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
  const middle = { x: held.x + held.width / 2, y: held.y + held.height / 2 }
  const own = card.place === 'spots' ? [card.spot] : []
  const near = [...freeSpots(s.things), ...own]
    .map(spot => {
      const there = cardSpot(l, { place: 'spots', spot }, aroundOf(s, null))
      const x = there.x + there.width / 2
      const y = there.y + there.height / 2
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
