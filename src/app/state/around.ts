import type { Around } from '../layout/spot.ts'
import { cardsIn, chipsIn, count, type Thing } from '../things/thing.ts'
import { between, dealNeedsChange } from '../things/said.ts'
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
    !dealNeedsChange(t) &&
    (t.hand?.due ||
      (between(t) && t.players.filter(p => p.on && p.chips > 0).length > 1))
  const fingers = s.hand ? heldAt(s.hand) : s.pendingExchange?.at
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
    raised
  }
}
