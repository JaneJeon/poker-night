import { CASE } from '../../engine.ts'
import { ChipOutline } from '../draw/ChipOutline.tsx'
import { isFreePlace } from '../layout/layout.ts'
import { AT_REST, chipSpot } from '../layout/spot.ts'
import { HIGH, KINDS } from '../things/thing.ts'
import { useLayout } from './context.ts'

/** Before the first hand, each empty place shows the very chips that will stand there. */
export function FreePlaces() {
  const layout = useLayout()
  const free = Object.keys(layout.seats).filter(isFreePlace)
  const stacks = KINDS.flatMap((kind, i) =>
    Array.from({ length: Math.ceil(CASE[i] / HIGH) }, (_, nth) => {
      const spot = nth * HIGH
      return { kind, spot, n: Math.min(HIGH, CASE[i] - spot) }
    })
  )
  return free.flatMap(id =>
    stacks.map(({ kind, spot, n }) => {
      const place = `stacks:${id}` as const
      const box = chipSpot(layout, { place, kind, spot }, AT_REST)
      return (
        <div
          key={`${id} ${kind} ${spot}`}
          className="chip-outline"
          style={{
            left: box.x,
            top: box.y,
            width: box.width,
            height: box.height,
            zIndex: box.z
          }}
        >
          <ChipOutline kind={kind} n={n} />
        </div>
      )
    })
  )
}
