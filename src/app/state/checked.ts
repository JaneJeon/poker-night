import type { TableState } from './state.ts'

/** Checks shown as a new paced act, never a reconstructed table. */
export function checked(was: TableState, now: TableState) {
  if (
    was.soundEpoch !== now.soundEpoch ||
    !now.quiet ||
    now.soundAct !== 'say' ||
    now.table === was.table
  )
    return []
  const before = new Map(was.table?.hand?.seats.map(s => [s.id, s.last?.k]))
  return (now.table?.hand?.seats ?? [])
    .filter(s => s.last?.k === 'check' && before.get(s.id) !== 'check')
    .map(s => s.id)
}
