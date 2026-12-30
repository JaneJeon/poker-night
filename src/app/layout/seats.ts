import type { Said } from '../things/said.ts'
import { MAX_PLAYERS } from '../../engine.ts'
import { freePlace } from './layout.ts'

/** Where you'd sit, while you stand at the door. */
const NEXT_PLACE = 'door'

/** Everybody at the table, clockwise, starting with you. Until the first hand all four places are there, taken or not, so nobody moves when
 * somebody sits down. From then on there are only the people who play. */
export function seatedAround(said: Said | null) {
  if (!said) return []
  const ids = said.players.map(p => p.id)
  if (!said.me) ids.push(NEXT_PLACE)
  if (!said.hands && !said.hand)
    while (ids.length < MAX_PLAYERS) ids.push(freePlace(ids.length))
  const you = ids.indexOf(said.me ?? NEXT_PLACE)
  return [...ids.slice(you), ...ids.slice(0, you)]
}
