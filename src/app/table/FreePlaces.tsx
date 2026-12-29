import { CASE } from '../../engine.ts'
import { ChipOutline } from '../draw/ChipOutline.tsx'
import { isFreePlace } from '../layout/layout.ts'
import { chipSpot, type Around } from '../layout/spot.ts'
import { HIGH, KINDS } from '../things/thing.ts'
import { useLayout } from './context.ts'

const AT_REST: Around = {
  dealer: null,
  fingers: null,
  carried: null,
  parted: null,
  raised: false
}

/** Before the first hand, the empty places show precisely the chips that will stand there. */
export function FreePlaces() {
  const layout = useLayout()
  return (
    <>
      {Object.keys(layout.seats)
        .filter(isFreePlace)
        .map(id => (
          <div key={id} data-free-place={id}>
            {KINDS.flatMap((kind, i) =>
              Array.from({ length: Math.ceil(CASE[i] / HIGH) }, (_, stack) => {
                const spot = stack * HIGH
                const box = chipSpot(
                  layout,
                  { place: `stacks:${id}`, kind, spot },
                  AT_REST
                )
                return (
                  <div
                    key={`${kind}:${spot}`}
                    className="chip-outline"
                    style={{
                      left: box.x,
                      top: box.y,
                      width: box.width,
                      height: box.height,
                      zIndex: box.z
                    }}
                  >
                    <ChipOutline
                      kind={kind}
                      n={Math.min(HIGH, CASE[i] - spot)}
                    />
                  </div>
                )
              })
            )}
          </div>
        ))}
    </>
  )
}
