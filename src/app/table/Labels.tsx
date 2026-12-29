import type { Box } from '../layout/layout.ts'
import type { ChipPlace } from '../things/place.ts'
import { chipsIn, worthOf } from '../things/thing.ts'
import { useLayout, useTable } from './context.ts'

/** Every word and number on the table, each in the box beside the thing it labels. */
export function Labels() {
  const { seats, heapCount, mine } = useLayout()
  const names = useTable(s => s.table?.players)
  return (
    <>
      {names?.map(p => (
        <div key={p.id}>
          <Label box={seats[p.id].name}>
            <span className="name">{p.name}</span>
          </Label>
          <Count box={seats[p.id].count} place={`stacks:${p.id}`} />
        </div>
      ))}
      <Count box={heapCount} place="heap" />
      <Count box={mine.clothCount} place="cloth" />
    </>
  )
}

export function Label({
  box,
  children
}: {
  box: Box
  children: React.ReactNode
}) {
  const { x, y, width, height } = box
  return (
    <div
      className="label"
      style={{ left: x, top: y, width, height, fontSize: height * 0.78 }}
    >
      {children}
    </div>
  )
}

/** Counts the chips of the one place it stands by: the ones that have landed there. */
function Count({ box, place }: { box: Box; place: ChipPlace }) {
  const worth = useTable(s =>
    worthOf(chipsIn(s.things, place).filter(c => !s.trips.has(c.id)))
  )
  if (!worth) return null
  return (
    <Label box={box}>
      <span className="count">{worth}</span>
    </Label>
  )
}
