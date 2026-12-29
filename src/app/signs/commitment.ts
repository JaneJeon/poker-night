// What the middle action says when the selected payment cannot be committed.
import { offeredAt } from '../state/target.ts'
import type { TableState } from '../state/state.ts'
import { bet } from '../things/offers.ts'
import { chipsIn, count } from '../things/thing.ts'
import type { Reason } from '../things/limits.ts'

/** When the exact payment cannot be said, leave the chips editable and say why in the action's place. */
export function blockedCommitment(s: TableState): Reason | null {
  const { table, hand, target } = s
  if (!table || s.quiet || s.said) return null
  const offer =
    hand?.moved && target
      ? offeredAt(s, target.place)
      : !hand &&
          table.options &&
          (!s.pendingExchange || s.pendingExchange.uncertain)
        ? bet(table, count(chipsIn(s.things, 'cloth')))
        : null
  return offer?.does === 'nothing' &&
    (offer.why?.why === 'unmatchable raise' ||
      offer.why?.why === 'loan leaves call')
    ? offer.why
    : null
}
