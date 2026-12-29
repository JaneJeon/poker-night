// While you carry chips: their outline in every place that would take them. The place itself answers, with nothing beside it.
import type { Chips } from '../../engine.ts'
import { offeredAt, type Carrying } from '../state/target.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, count, KINDS } from '../things/thing.ts'

export interface Landing {
  place: ChipPlace
  chips: Chips
}

export function landings(state: Carrying): Landing[] {
  const { table, things, hand } = state
  if (!table?.me || !hand?.moved) return []
  if (hand.grip.is !== 'chips' && hand.grip.is !== 'cloth') return []
  const me = table.me
  const chips = count(chipsIn(things, 'fingers'))
  const others = table.players.filter(p => p.id !== me)
  const places: ChipPlace[] = [
    `stacks:${me}`,
    'cloth',
    'heap',
    ...others.map((p): ChipPlace => `stacks:${p.id}`)
  ]
  return places
    .filter(place => {
      const { does } = offeredAt(state, place)
      if (does === 'nothing') return false
      // On your turn chips on the heap are a bet, and a bet lands on your bet spot.
      return !(place === 'heap' && does === 'bet')
    })
    .map(place => ({ place, chips }))
}

/** The chips that would come back if you let go here: the top ones of that place. */
export function comingBack(state: Carrying, place: ChipPlace | null): string[] {
  const { table, things } = state
  if (!table?.me || !place) return []
  const offer = offeredAt(state, place)
  if (offer.does !== 'exchange') return []
  const { gets } = offer
  return KINDS.flatMap((kind, i) =>
    chipsIn(things, offer.place, kind)
      .sort((a, b) => b.spot - a.spot)
      .slice(0, gets[i])
      .map(c => c.id)
  )
}
