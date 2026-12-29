import type { Said } from '../things/said.ts'
import { settle } from '../things/settle.ts'
import { homeward } from '../things/home.ts'
import {
  epochChanged,
  stackEpoch,
  unsaidChips,
  packedThings
} from '../things/stack-places.ts'
import type { TableState } from './state.ts'

/** A rollback can deliver an earlier source-bearing request as an ordinary old action. Its
 * physical source is no longer known to any seat. The first changed snapshot is then a direct recovery. */
function changedDecision(was: Said | null, now: Said) {
  return (
    !!was &&
    (was.v !== now.v ||
      was.news?.n !== now.news?.n ||
      was.players.map(p => [p.id, ...p.has].join()).join(' ') !==
        now.players.map(p => [p.id, ...p.has].join()).join(' '))
  )
}

export function stackRecovery(
  old: Said | null,
  said: Said,
  unknownAfterRollback: boolean
) {
  const switched = epochChanged(old, said)
  const changed = changedDecision(old, said)
  if (switched)
    unknownAfterRollback =
      stackEpoch(old) !== null && stackEpoch(said) === null && !changed
  const unknownAct = unknownAfterRollback && changed
  return {
    snap: switched || unknownAct,
    unknownAfterRollback: unknownAct ? false : unknownAfterRollback
  }
}
export function recoveredTable(
  state: TableState,
  said: Said
): Partial<TableState> {
  const home = homeward(state.things, unsaidChips(state.things), said.me)
  const current = settle(
    stackEpoch(said) === null ? packedThings(home) : home,
    said,
    'look'
  )
  return {
    table: said,
    things: current.things,
    trips: new Map(),
    snap: true,
    quiet: false,
    soundAct: null,
    hand: null,
    target: null,
    pointed: null,
    peek: 0,
    glimpses: new Map(),
    said: false,
    pendingExchange: null
  }
}
