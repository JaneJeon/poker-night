import { useShallow } from 'zustand/react/shallow'
import type { Chips } from '../../engine.ts'
import { ChipOutline } from '../draw/ChipOutline.tsx'
import { cardSpot, chipSpot, type Around, type Spot } from '../layout/spot.ts'
import { landings } from '../signs/landings.ts'
import { outlines, type Outline } from '../signs/outlines.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, free, HIGH, KINDS, type Kind } from '../things/thing.ts'
import { useLayout, useTable } from './context.ts'
import './outlines.css'

const LYING: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  raised: false
}
/** What stands where the stacks of somebody without chips stood. */
const A_STACK: Chips = [0, 0, 5]

/** What isn't here and has its place here: what the table waits for, and where the things you carry could land. */
export function Outlines() {
  const layout = useLayout()
  const { table, things, hand, over, quiet } = useTable(
    useShallow(({ table, things, hand, over, quiet }) => {
      return { table, things, hand, over, quiet }
    })
  )
  if (!table) return null
  const awaited = quiet ? [] : outlines(table, things)
  const carried = landings({ table, things, hand })
  // Where your bet would land the outline of what you hold says more than that of what you owe.
  const covered = new Set(carried.map(l => l.place))
  const stacks = [
    ...awaited.flatMap(asChips).filter(l => !covered.has(l.place)),
    ...carried
  ]
  return (
    <>
      {stacks.flatMap(({ place, chips }) =>
        KINDS.map((kind, i) => (
          <ChipsToCome
            key={`${place} ${kind}`}
            place={place}
            kind={kind}
            n={chips[i]}
            isOver={over === place}
          />
        ))
      )}
      {awaited.some(o => o.of === 'cards') &&
        [0, 1].map(spot => (
          <div
            key={spot}
            className="card-outline"
            style={boxAt(cardSpot(layout, { place: 'spots', spot }, LYING))}
          />
        ))}
    </>
  )
}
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
    useShallow(s => chipsIn(s.things, place, kind).map(c => c.spot))
  )
  const spots = free(taken, n)
  const stackOf = (spot: number) =>
    place === 'heap' ? spot : Math.floor(spot / HIGH)
  const lowest = spots.filter(
    (spot, i) => i === 0 || stackOf(spot) !== stackOf(spots[i - 1])
  )
  return lowest.map(spot => {
    const high = spots.filter(s => stackOf(s) === stackOf(spot)).length
    const box = chipSpot(layout, { place, kind, spot }, LYING)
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
