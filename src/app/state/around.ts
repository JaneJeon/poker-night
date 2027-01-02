import { AT_REST, type Around, type Point } from '../layout/spot.ts'
import { paymentInHand, type Carrying } from './target.ts'
import { at, whose } from '../things/place.ts'
import { between } from '../things/said.ts'
import {
  cardsIn,
  chipsIn,
  count,
  type Thing,
  type Things
} from '../things/thing.ts'
import { carried, carriesCard, heldAt } from './grip.ts'
import type { TableState } from './state.ts'

/** Everything besides the screen that decides where this thing lies. */
export function aroundOf(
  s: TableState,
  thing: Thing | null,
  raised = false
): Around {
  const carries = s.hand && thing && carriesCard(s.hand, thing.id)
  const t = s.table
  const dealReady =
    t &&
    !s.quiet &&
    (t.hand?.due ||
      (between(t) && t.players.filter(p => p.on && p.chips > 0).length > 1))
  const fingers = fingersOf(s, s.released?.at)
  return {
    dealer: s.table?.dealer ?? null,
    looseDeck: dealReady ? cardsIn(s.things, 'deck').at(-1)?.spot : undefined,
    fingers,
    carried: carries ? carried(s.hand!) : null,
    parted: s.pointed,
    row:
      thing?.is === 'card' ? rowOf(s.things, whose(thing.place)) : AT_REST.row,
    raised
  }
}
function rowOf(things: Things, who: string): Around['row'] {
  if (!who) return AT_REST.row
  let open = 0
  let hidden = 0
  let shown = false
  for (const thing of things) {
    if (thing.is !== 'card' || whose(thing.place) !== who) continue
    if (at(thing.place) === 'open') open++
    else hidden++
    if (at(thing.place) === 'hidden' && thing.up) shown = true
  }
  const paid = things.some(t => t.is === 'chip' && t.place === `bet:${who}`)
  return { open, hidden, shown, paid }
}

export function fingersOf(
  s: Carrying,
  released?: Point | null
): Around['fingers'] {
  const point = s.hand ? heldAt(s.hand) : released
  if (!point) return null
  const held = count(chipsIn(s.things, 'fingers'))
  const payment = paymentInHand(s)
  return {
    ...point,
    chips: payment ?? held,
    together: payment ? held : undefined
  }
}
