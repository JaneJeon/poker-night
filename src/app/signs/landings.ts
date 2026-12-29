// While you carry chips: their outline in every place that would take them. The place itself answers, with nothing beside it.
import type { Chips } from '../../engine.ts'
import type { TableState } from '../state/state.ts'
import { offerAt } from '../things/offers.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, count, KINDS } from '../things/thing.ts'

export interface Landing {
  place: ChipPlace
  chips: Chips
}
type Carrying = Pick<TableState, 'table' | 'things' | 'hand'>

export function landings({ table, things, hand }: Carrying): Landing[] {
  if (!table?.me || !hand?.moved) return []
  if (hand.grip.is !== 'chips' && hand.grip.is !== 'cloth') return []
  const me = table.me
  const chips = count(chipsIn(things, 'fingers'))
  const others = table.players.filter(p => p.id !== me)
  const places: ChipPlace[] = [
    `stacks:${me}`,
    'cloth',
    `bet:${me}`,
    'heap',
    ...others.map((p): ChipPlace => `stacks:${p.id}`)
  ]
  return places
    .filter(place => {
      const { does } = offerAt(place, table, things)
      if (does === 'nothing') return false
      // On your turn chips on the heap are a bet, and a bet lands on your bet spot.
      return !(place === 'heap' && does === 'bet')
    })
    .map(place => ({ place, chips }))
}

/** The chips that would come back if you let go here: the top ones of that place. */
export function comingBack(
  { table, things }: Carrying,
  place: ChipPlace | null
): string[] {
  if (!table?.me || !place) return []
  const offer = offerAt(place, table, things)
  if (offer.does !== 'exchange') return []
  const { gets } = offer
  return KINDS.flatMap((kind, i) =>
    chipsIn(things, offer.place, kind)
      .sort((a, b) => b.spot - a.spot)
      .slice(0, gets[i])
      .map(c => c.id)
  )
}
