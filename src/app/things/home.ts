// Chips that are held or lie beside somebody's stacks go back onto those stacks.
import { at, whose, type ChipPlace } from './place.ts'
import {
  changed,
  chipsIn,
  free,
  isChip,
  type Chip,
  type Things
} from './thing.ts'

/** Each chip goes to the spot it came from if that's still free, and otherwise to the lowest free one. */
export function homeward(
  things: Things,
  going: readonly Chip[],
  me: string | null
): Things {
  const next = new Map<string, Chip>()
  const taken = new Map<string, Set<number>>()
  const spotsOf = (place: ChipPlace, chip: Chip) => {
    const key = `${place}/${chip.kind}`
    const known = taken.get(key)
    if (known) return known
    const spots = new Set(chipsIn(things, place, chip.kind).map(c => c.spot))
    taken.set(key, spots)
    return spots
  }
  for (const chip of [...going].sort((a, b) => order(a) - order(b))) {
    const place: ChipPlace = `stacks:${whose(chip.place) || me}`
    const spots = spotsOf(place, chip)
    const back = chip.from !== null && !spots.has(chip.from)
    const spot = back ? chip.from! : free(spots, 1)[0]
    spots.add(spot)
    next.set(chip.id, { ...chip, place, spot, from: null })
  }
  return changed(things, next)
}
const order = (c: Chip) => c.from ?? c.spot

/** Places whose chips are somebody's, but don't lie on their stacks. */
const BESIDE = ['fingers', 'cloth', 'won']
export const isBeside = (place: string) =>
  BESIDE.includes(at(place as ChipPlace))
export const beside = (things: Things, places: ReadonlySet<string>) =>
  things.filter(isChip).filter(c => places.has(c.place))
