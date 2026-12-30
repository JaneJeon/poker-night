import { useShallow } from 'zustand/react/shallow'
import { NONE, type Chips } from '../../engine.ts'
import { ChipOutline } from '../draw/ChipOutline.tsx'
import { AT_REST, chipSpot, type Spot } from '../layout/spot.ts'
import { landings } from '../signs/landings.ts'
import { outlines, type Outline } from '../signs/outlines.ts'
import type { ChipPlace } from '../things/place.ts'
import { free, HIGH, isChip, KINDS, type Kind } from '../things/thing.ts'
import { useLayout, useTable } from './context.ts'
import { offeredAt } from '../state/target.ts'
import { paidBy } from '../state/around.ts'
import { youChoose } from '../signs/lit.ts'
import { cardPlaces } from '../touch/drop.ts'
import './outlines.css'

/** What stands where the stacks of somebody without chips stood. */
const A_STACK: Chips = [0, 0, 5]

/** What isn't here and has its place here: what the table waits for, and where the things you carry could land. */
export function Outlines() {
  const layout = useLayout()
  const { table, things, hand, target, quiet } = useTable(
    useShallow(({ table, things, hand, target, quiet }) => {
      return { table, things, hand, target, quiet }
    })
  )
  if (!table) return null
  let awaited = quiet ? [] : outlines(table, things)
  const carrying = { table, things, hand, target }
  const carried = landings(carrying)
  awaited = awaited.filter(
    outline =>
      !(outline.place === 'cloth' || outline.of === 'stack') ||
      !carried.some(landing => landing.place === outline.place)
  )
  // One outline for each place: as much as is awaited there, or as you carry if that's more.
  const stacks = new Map<ChipPlace, Chips>()
  for (const { place, chips } of [...awaited.flatMap(asChips), ...carried]) {
    stacks.set(place, more(stacks.get(place) ?? NONE, chips))
  }
  // What you lay out and what you bet stand in the same spots, so one outline is enough.
  const bet: ChipPlace = `bet:${table.me}`
  if (stacks.has('cloth')) stacks.delete(bet)
  const isOver = (ground: ChipPlace) => {
    if (!target) return false
    const offer = offeredAt(carrying, target.place)
    if (offer.does === 'nothing') return false
    // An already offered exchange stays an exchange even when the turn passes.
    if (offer.does === 'bet') return ground === bet || ground === 'cloth'
    return target.place === ground
  }
  return (
    <>
      {[...stacks].flatMap(([place, chips]) =>
        KINDS.map((kind, i) => (
          <ChipsToCome
            key={`${place} ${kind}`}
            place={place}
            kind={kind}
            n={chips[i]}
            isOver={isOver(place)}
          />
        ))
      )}
      {!quiet &&
        youChoose(table) &&
        cardPlaces(carrying, layout).map(({ spot, box, isOver }) => (
          <div
            key={spot}
            className="card-outline"
            data-over={isOver}
            style={boxAt(box)}
          />
        ))}
    </>
  )
}
const more = (a: Chips, b: Chips) => a.map((n, i) => Math.max(n, b[i])) as Chips
function asChips(o: Outline): { place: ChipPlace; chips: Chips }[] {
  if (o.of === 'chips') return [{ place: o.place, chips: o.chips }]
  return o.of === 'stack' ? [{ place: o.place, chips: A_STACK }] : []
}

interface ChipsToComeProps {
  place: ChipPlace
  kind: Kind
  n: number
  isOver: boolean
}
/** In the very spots the chips will lie in: one outline for each stack they make. */
function ChipsToCome({ place, kind, n, isOver }: ChipsToComeProps) {
  const layout = useLayout()
  const taken = useTable(
    useShallow(s =>
      s.things
        .filter(isChip)
        .filter(c => c.kind === kind && c.place === place)
        .map(c => c.spot)
    )
  )
  const paid = useTable(useShallow(s => paidBy(s.things, layout.me)))
  const spots = free(taken, n)
  const stackOf = (spot: number) =>
    place === 'heap' ? spot : Math.floor(spot / HIGH)
  const lowest = spots.filter(
    (spot, i) => i === 0 || stackOf(spot) !== stackOf(spots[i - 1])
  )
  return lowest.map(spot => {
    const high = spots.filter(s => stackOf(s) === stackOf(spot)).length
    const box = chipSpot(layout, { place, kind, spot }, { ...AT_REST, paid })
    return (
      <div
        key={spot}
        className="chip-outline"
        data-over={isOver}
        style={{ ...boxAt(box), zIndex: box.z }}
      >
        <ChipOutline kind={kind} n={high} />
      </div>
    )
  })
}
const boxAt = ({ x, y, width, height }: Spot) => {
  return { left: x, top: y, width, height }
}
