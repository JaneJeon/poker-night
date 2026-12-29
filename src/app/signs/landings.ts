// While you carry chips: their outline in every place that would take them. The place itself answers, with nothing beside it.
import { NONE, plus, type Chips } from '../../engine.ts'
import { offeredAt, type Carrying } from '../state/target.ts'
import { callRemainder } from '../things/call.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, count, KINDS } from '../things/thing.ts'
import { columnKey } from '../things/stack-places.ts'
import { exchangeReturnSlots } from '../things/exchange-stacks.ts'
import type { TableState } from '../state/state.ts'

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
  const places: ChipPlace[] = [
    `stacks:${me}`,
    'cloth',
    `bet:${me}`,
    'heap',
    ...others.map((p): ChipPlace => `stacks:${p.id}`)
  ]
  return places.flatMap(place => {
    const offer = offeredAt(state, place)
    if (offer.does === 'nothing') return []
    if (offer.does === 'bet')
      return [{ place: `bet:${me}`, chips: offer.chips }]
    if (offer.does === 'lay out') {
      const there = plus(count(chipsIn(things, 'cloth')), chips)
      const rest = callRemainder(table, there, table.options?.call ?? 0)
      return [{ place, chips: plus(chips, rest ?? NONE) }]
    }
    return [{ place, chips }]
  })
}

/** The chips that would come back if you let go here: the top ones of that place. */
export function comingBack(
  state: Carrying & Partial<Pick<TableState, 'glimpses' | 'latestNews'>>,
  place: ChipPlace | null
): string[] {
  const { table, things } = state
  if (!table?.me || !place) return []
  const offer = offeredAt(state, place)
  if (offer.does !== 'exchange') return []
  const { gets } = offer
  const source =
    offer.place === 'heap'
      ? null
      : exchangeReturnSlots(
          table,
          offer.with,
          gets,
          state.glimpses,
          state.latestNews
        )
  if (source)
    return Object.entries(source).flatMap(([key, n]) =>
      chipsIn(things, offer.place)
        .filter(c => columnKey(c.kind, c.spot) === key)
        .sort((a, b) => b.spot - a.spot)
        .slice(0, n)
        .map(c => c.id)
    )
  return KINDS.flatMap((kind, i) =>
    chipsIn(things, offer.place, kind)
      .sort((a, b) => b.spot - a.spot)
      .slice(0, gets[i])
      .map(c => c.id)
  )
}
