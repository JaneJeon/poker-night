// Letting go: what you hold lands in the place it's over, and if that says something, it's said.
import { cardSpot } from '../layout/spot.ts'
import { placeUnder } from '../layout/under.ts'
import { aroundOf } from '../state/around.ts'
import { act } from '../talk/talk.ts'
import type { TableState } from '../state/state.ts'
import {
  bet,
  bringBack,
  freeSpots,
  handOver,
  layOut,
  letGo,
  moveCard
} from '../things/hand.ts'
import type { ChipPlace } from '../things/place.ts'
import { seatOf } from '../things/said.ts'
import { isCard, type Card } from '../things/thing.ts'
import { heldAt } from '../state/grip.ts'
import { offerAt, type Offer } from '../things/offers.ts'
import type { Hands } from './touch.ts'

const SETTLES = 130 // onto its spot, right under your hand
const GOES_OVER = 240 // after a tap
const GOES_BACK = 260
const COMES_BACK = 420

/** Nothing is in your hand any more. */
const LET_GO = { hand: null, over: null }

export function dropChips(hands: Hands, place = placeOf(hands)) {
  const { table, say } = hands
  const { things, table: said, hand } = table.store.getState()
  const me = said!.me!
  const settles = hand?.moved ? SETTLES : GOES_OVER
  const offer: Offer = place ? offerAt(place, said!, things) : { does: 'home' }
  // What came off the cloth can be bet or go home, and nothing else.
  const cloth = hand?.grip.is === 'cloth'
  switch (cloth && !mayClothDo(offer) ? 'home' : offer.does) {
    case 'lay out':
      return table.move(layOut(things, me), settles, { ...LET_GO })
    case 'home':
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO })
    case 'nothing': {
      const why = offer.does === 'nothing' ? offer.why : null
      return table.move(letGo(things, me), GOES_BACK, { ...LET_GO, why })
    }
  }
  if (offer.does === 'bet') {
    table.move(bet(things, me), SETTLES, { ...LET_GO, said: true })
    say(act(said!, offer.move))
  }
  if (offer.does === 'exchange') {
    const given = handOver(things, offer.place)
    table.move(given, SETTLES, { ...LET_GO, said: true })
    const back = bringBack(given, offer.place, offer.gets, me)
    table.move(back, COMES_BACK)
    for (const k of offer.swaps) say({ t: 'swap', k, with: offer.with })
  }
  if (offer.does === 'lend') {
    const given = handOver(things, `stacks:${offer.to}`)
    table.move(given, SETTLES, { ...LET_GO, said: true })
    say({ t: 'lend', to: offer.to, c: offer.chips })
  }
}
const mayClothDo = (o: Offer) =>
  ['bet', 'home', 'lay out', 'nothing'].includes(o.does)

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
  const [spot] = freeSpots(s.things)
  const out = card.place !== 'spots' && spot !== undefined
  putCard({ table }, s, card, out ? spot : null, GOES_BACK)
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
  putCard({ table }, s, card, near?.spot ?? null, near ? SETTLES : GOES_BACK)
}
function putCard(
  { table }: Pick<Hands, 'table'>,
  s: TableState,
  card: Card,
  spot: number | null,
  ms: number
) {
  const things =
    spot === null
      ? moveCard(s.things, card.id, `hand:${s.table!.me!}`, ownPlace(s, card))
      : moveCard(s.things, card.id, 'spots', spot)
  table.move(things, ms, { ...LET_GO }, [card.id])
}
