// What's under a point: a thing, or the ground of a place.
import type { ChipPlace } from '../things/place.ts'
import type { Thing, Things } from '../things/thing.ts'
import {
  isFreePlace,
  type Box,
  type HeapGround,
  type Layout,
  type StackGround
} from './layout.ts'
import { spotOf, type Around, type Point } from './spot.ts'

const inside = (p: Point, b: Box, margin = 0) =>
  p.x >= b.x - margin &&
  p.x <= b.x + b.width + margin &&
  p.y >= b.y - margin &&
  p.y <= b.y + b.height + margin

/** The thing that lies on top there. */
export function thingUnder(
  l: Layout,
  things: Things,
  point: Point,
  around: Around
): Thing | null {
  let top: { thing: Thing; z: number } | null = null
  for (const thing of things) {
    if (thing.place === 'case') continue
    const spot = spotOf(l, thing, around)
    if (inside(point, spot) && (!top || spot.z >= top.z))
      top = { thing, z: spot.z }
  }
  return top?.thing ?? null
}

/** The ground of stacks, with room for whole ones. */
export function groundBox(g: StackGround | HeapGround): Box {
  if (g.is === 'heap') return heapBox(g)
  const columns = g.columns.black + g.columns.red + g.columns.white
  const height = g.size * 1.45
  return {
    x: g.x,
    y: g.floor - height,
    width: columns * g.size * (1 + 0.05),
    height
  }
}
const heapBox = (g: HeapGround): Box => {
  if (g.flat)
    return {
      x: g.x - g.size * 2.3,
      y: g.y - g.size * 0.6,
      width: g.size * 4.6,
      height: g.size
    }
  return {
    x: g.x - g.size * 1.9,
    y: g.y - g.size * 1.1,
    width: g.size * 3.8,
    height: g.size * 2.2
  }
}
/** The place for chips that this point is over, with a little margin. The nearer ones come first. */
export function placeUnder(l: Layout, point: Point): ChipPlace | null {
  const { mine, me, heap } = l
  const others = Object.entries(l.seats).filter(
    ([id]) => id !== me && !isFreePlace(id)
  )
  const places: [ChipPlace, Box][] = [
    [`stacks:${me}`, groundBox(mine.stacks)],
    ['cloth', groundBox(mine.cloth)],
    [`bet:${me}`, groundBox(mine.bet)],
    ['heap', heapBox(heap)],
    ...others.map(([id, seat]): [ChipPlace, Box] => [
      `stacks:${id}`,
      groundBox(seat.stacks)
    ])
  ]
  const distance = (b: Box) =>
    Math.hypot(point.x - b.x - b.width / 2, point.y - b.y - b.height / 2)
  const directly = places
    .filter(([, box]) => inside(point, box))
    .sort((a, b) => distance(a[1]) - distance(b[1]))[0]
  if (directly) return directly[0]
  // A generous reversible place is useful; dropping just beside somebody else's money must not commit an act.
  const margin = mine.stacks.size / 5
  return (
    places.find(([place, box]) =>
      inside(
        point,
        box,
        place === 'cloth' || place === `stacks:${me}` ? margin : margin / 4
      )
    )?.[0] ?? null
  )
}
