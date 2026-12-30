import { AT_REST, type Around } from '../layout/spot.ts'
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
  const fingers = s.hand ? heldAt(s.hand) : s.released?.at
  return {
    dealer: s.table?.dealer ?? null,
    looseDeck: dealReady ? cardsIn(s.things, 'deck').at(-1)?.spot : undefined,
    fingers: fingers
      ? {
          ...fingers,
          chips: count(chipsIn(s.things, 'fingers'))
        }
      : null,
    carried: carries ? carried(s.hand!) : null,
    parted: s.pointed,
    paid: paidBy(s.things, t?.me ?? null),
    row:
      thing?.is === 'card' ? rowOf(s.things, whose(thing.place)) : AT_REST.row,
    raised
  }
}
/** The chips somebody has bet this round. */
export const paidBy = (things: Things, who: string | null) =>
  count(chipsIn(things, `bet:${who}`))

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
  return { open, hidden, shown }
}
