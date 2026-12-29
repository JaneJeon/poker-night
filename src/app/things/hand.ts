// What your own hand does with things. This and settle.ts are the only two that can move anything.
import type { Chips } from '../../engine.ts'
import { groundOf, type CardPlace } from './place.ts'
import { homeward } from './home.ts'
import {
  cardsIn,
  changed,
  chipsIn,
  free,
  HIGH,
  isCard,
  isChip,
  KINDS,
  type Card,
  type Chip,
  type Kind,
  type Things
} from './thing.ts'

export const stackOf = (chip: Pick<Chip, 'spot'>) =>
  Math.floor(chip.spot / HIGH)

/** The chips of one of your stacks, the top one first. */
export const stackFromTop = (
  things: Things,
  me: string,
  kind: Kind,
  stack: number
) =>
  chipsIn(things, `stacks:${me}`, kind)
    .filter(c => stackOf(c) === stack)
    .sort((a, b) => b.spot - a.spot)

/** Puts these chips where the lowest spots of a place are free, in the order they lie in now. Those that lie on that ground already stay
 * where they are. */
function put(
  things: Things,
  chips: readonly Chip[],
  place: Chip['place'],
  from: (c: Chip) => number | null,
  me: string | null = null
): Things {
  const next = new Map<string, Chip>()
  const isThere = (c: Chip) => groundOf(c.place, me) === groundOf(place, me)
  for (const chip of chips.filter(isThere))
    next.set(chip.id, { ...chip, place, from: from(chip) })
  for (const kind of KINDS) {
    const ofKind = things.filter(isChip).filter(c => c.kind === kind)
    const taken = ofKind.filter(isThere).map(c => c.spot)
    const going = chips
      .filter(c => c.kind === kind && !isThere(c))
      .sort((a, b) => a.spot - b.spot)
    const spots = free(taken, going.length)
    going.forEach((c, i) =>
      next.set(c.id, { ...c, place, spot: spots[i], from: from(c) })
    )
  }
  return changed(things, next)
}

/** Up into your fingers. They remember where they came from, also when that was by way of the cloth. */
export const take = (things: Things, chips: readonly Chip[]) =>
  put(things, chips, 'fingers', c => c.from ?? c.spot)
export const layOut = (things: Things, me: string) =>
  put(things, chipsIn(things, 'fingers'), 'cloth', c => c.from, me)
export const letGo = (things: Things, me: string) =>
  homeward(things, chipsIn(things, 'fingers'), me)
/** Everything you hold and everything you laid out is bet. */
export const bet = (things: Things, me: string) =>
  put(
    things,
    [...chipsIn(things, 'fingers'), ...chipsIn(things, 'cloth')],
    `bet:${me}`,
    () => null,
    me
  )
/** What you hold goes to somebody, or on the heap. */
export const handOver = (things: Things, to: 'heap' | `stacks:${string}`) =>
  put(things, chipsIn(things, 'fingers'), to, () => null)
/** The other half of an exchange: chips off the top of a place come onto your stacks. */
export function bringBack(
  things: Things,
  place: 'heap' | `stacks:${string}`,
  gets: Chips,
  me: string
): Things {
  const coming = KINDS.flatMap((kind, i) =>
    chipsIn(things, place, kind)
      .sort((a, b) => b.spot - a.spot)
      .slice(0, gets[i])
  )
  return put(things, coming, `stacks:${me}`, () => null)
}
/** Back onto your stacks: the top chip of one colour on the cloth. */
export function takeBack(things: Things, me: string, kind: Kind): Things {
  const top = chipsIn(things, 'cloth', kind).sort((a, b) => b.spot - a.spot)[0]
  return top ? homeward(things, [top], me) : things
}

export const freeSpots = (things: Things) =>
  [0, 1].filter(i => !cardsIn(things, 'spots').some(c => c.spot === i))

/** A card of the four goes to one of the two spots, or back to its own place in the hand. */
export function moveCard(
  things: Things,
  id: string,
  place: CardPlace,
  spot: number
): Things {
  const card = things.filter(isCard).find(c => c.id === id)
  if (!card) return things
  const next: Card = { ...card, place, spot }
  return changed(things, new Map([[id, next]]))
}
