import { MAX_PLAYERS } from '../../engine.ts'
import { between, seatOf, type Said } from '../things/said.ts'

/** Whoever isn't here and holds no cards can give up their place, once somebody new needs one because all are taken. What they won stays
 * with them until the next deal. */
export function placesToFree(table: Said): string[] {
  if (!table.me || table.players.length < MAX_PLAYERS) return []
  const over = table.hand?.over
  return table.players
    .filter(p => !p.on && p.id !== table.me)
    .filter(p => between(table) || !seatOf(table, p.id))
    .filter(p => !over?.got[p.id] || over.stacked?.includes(p.id))
    .map(p => p.id)
}
