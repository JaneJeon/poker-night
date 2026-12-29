import type { Around } from '../layout/spot.ts'
import type { Thing } from '../things/thing.ts'
import { carried, carriesCard, heldAt } from './grip.ts'
import type { TableState } from './state.ts'

/** Everything besides the screen that decides where this thing lies. */
export function aroundOf(
  s: TableState,
  thing: Thing | null,
  raised = false
): Around {
  const carries = s.hand && thing && carriesCard(s.hand, thing.id)
  return {
    dealer: s.table?.dealer ?? null,
    fingers: s.hand && heldAt(s.hand),
    carried: carries ? carried(s.hand!) : null,
    parted: s.pointed,
    raised
  }
}
