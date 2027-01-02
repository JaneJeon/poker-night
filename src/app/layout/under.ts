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
import { spotOf, widthOf, type Around, type Point } from './spot.ts'

export const inside = (p: Point, b: Box, margin = 0) =>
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
export function groundBox(g: StackGround): Box {
  const height = g.size * 1.45
  return { x: g.x, y: g.floor - height, width: widthOf(g), height }
}
const heapBox = (g: HeapGround): Box => {
  const wide = g.size * (0.5 + 1.4 * (g.spread?.x ?? 1))
  return {
    x: g.x - wide,
    y: g.y - g.size * 1.1,
    width: wide * 2,
    height: g.size * 2.2
  }
}
/** The place for chips that this point is over, with a little margin. The nearer ones come first. */
export function placeUnder(
  l: Layout,
  point: Point,
  betting = false
): ChipPlace | null {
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
  if (betting) {
    const rim = mine.stacks.size * 0.42
    if (l.bigLetters) {
      // A short pull over your own cards is still on your side. Leave the
      // space above the open cards for chips you can still take back.
      const edge = mine.bet.x - mine.stacks.size * 0.18
      if (
        point.x >= edge &&
        point.x <= l.width - 5 &&
        point.y >= mine.word.y &&
        point.y <= mine.open.y
      ) {
        return point.x < (mine.bet.x + widthOf(mine.bet) + heap.x) / 2
          ? `bet:${me}`
          : 'heap'
      }
      if (
        point.x >= mine.open.x &&
        point.x <= l.width - mine.open.x &&
        point.y >= mine.word.y &&
        point.y <= mine.name.y + mine.name.height
      )
        return 'cloth'
    } else {
      if (inside(point, heapBox(heap), rim)) return 'heap'
      if (inside(point, groundBox(mine.bet), rim * 0.5)) return `bet:${me}`
      if (inside(point, groundBox(mine.cloth), rim * 0.5)) return 'cloth'
    }
  }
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
