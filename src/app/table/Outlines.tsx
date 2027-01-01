import { useShallow } from 'zustand/react/shallow'
import { ChipOutline } from '../draw/ChipOutline.tsx'
import { AT_REST, cardSpot, chipSpot, type Spot } from '../layout/spot.ts'
import { visibleOutlines } from '../signs/outlines.ts'
import type { ChipPlace } from '../things/place.ts'
import { free, HIGH, isChip, KINDS, type Kind } from '../things/thing.ts'
import { useLayout, useTable } from './context.ts'
import { offeredAt } from '../state/target.ts'
import './outlines.css'

/** What isn't here and has its place here: what the table waits for, and where the things you carry could land. */
export function Outlines() {
  const layout = useLayout()
  const { table, things, hand, target, quiet } = useTable(
    useShallow(({ table, things, hand, target, quiet }) => {
      return { table, things, hand, target, quiet }
    })
  )
  if (!table) return null
  const carrying = { table, things, hand, target }
  const bet: ChipPlace = `bet:${table.me}`
  const { stacks, awaited } = visibleOutlines({ ...carrying, quiet })
  const isOver = (ground: ChipPlace) => {
    if (!target?.place) return false
    const offer = offeredAt(carrying, target.place)
    if (offer.does === 'nothing') return false
    // An already offered exchange stays an exchange even when the turn passes.
    if (offer.does === 'bet') return ground === bet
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
      {awaited
        .flatMap(o => (o.of === 'cards' ? o.spots : []))
        .map(spot => (
          <div
            key={spot}
            className="card-outline"
            style={boxAt(cardSpot(layout, { place: 'spots', spot }, AT_REST))}
          />
        ))}
    </>
  )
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
  const spots = free(taken, n)
  const stackOf = (spot: number) =>
    place === 'heap' ? spot : Math.floor(spot / HIGH)
  const lowest = spots.filter(
    (spot, i) => i === 0 || stackOf(spot) !== stackOf(spots[i - 1])
  )
  return lowest.map(spot => {
    const high = spots.filter(s => stackOf(s) === stackOf(spot)).length
    const box = chipSpot(layout, { place, kind, spot }, AT_REST)
    return (
      <div
        key={spot}
        className="chip-outline"
        data-place={place}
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
