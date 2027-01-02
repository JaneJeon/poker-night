// A single personal landing distinguishes what you are laying out from what you are paying.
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
  if (
    hand.grip.is !== 'chips' &&
    hand.grip.is !== 'cloth' &&
    hand.grip.is !== 'won'
  )
    return []
  const me = table.me
  const chips = count(chipsIn(things, 'fingers'))
  const others = table.players.filter(p => p.id !== me)
  const over = state.target?.place
  const paying = over === 'heap' || over === `bet:${me}`
  const personal: ChipPlace =
    paying || hand.grip.is === 'cloth' ? `bet:${me}` : 'cloth'
  const places: ChipPlace[] = [
    `stacks:${me}`,
    personal,
    'heap',
    ...others.map((p): ChipPlace => `stacks:${p.id}`)
  ]
  return places.flatMap(place => {
    const offer = offeredAt(state, place === personal && paying ? over : place)
    if (
      offer.does === 'nothing' ||
      (paying && place === personal && offer.does !== 'bet')
    )
      return []
    if (offer.does === 'bet') {
      // One offer, even if the bet can be put on the pile or in front of you.
      if (
        place !== personal ||
        (over && offeredAt(state, over).does === 'exchange')
      )
        return []
      return [{ place, chips: offer.chips }]
    }
    return [{ place, chips }]
  })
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
