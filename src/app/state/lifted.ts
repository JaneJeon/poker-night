import { cardsIn, chipsIn, KINDS } from '../things/thing.ts'
import type { TableState } from './state.ts'

/** The hidden cards somebody else is looking at. */
export const lookedAt = ({ looks, things }: TableState): string[] =>
  [...looks].flatMap(([who, spots]) =>
    cardsIn(things, `hidden:${who}`)
      .filter(card => !card.up && spots.includes(card.spot))
      .map(card => card.id)
  )

/** The chips somebody else took up and hasn't bet yet: the top ones of their stacks. */
export function liftedChips({ lifted, things }: TableState): string[] {
  if (!lifted) return []
  return KINDS.flatMap((kind, i) =>
    chipsIn(things, `stacks:${lifted.who}`, kind)
      .sort((a, b) => b.spot - a.spot)
      .slice(0, lifted.chips[i])
      .map(c => c.id)
  )
}
