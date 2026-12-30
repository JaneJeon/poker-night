import { chipsIn, KINDS } from '../things/thing.ts'
import type { TableState } from './state.ts'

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
