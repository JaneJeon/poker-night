import { MAX_PLAYERS } from '../../engine.ts'
import type { Room } from '../talk/room.ts'
import { between, seatOf, type Said } from '../things/said.ts'
import { useLayout, useTable } from '../table/context.ts'
import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'

/** Only a full room needs someone's place, and cards in a running hand stay where they are. */
export function placesToFree(table: Said): string[] {
  if (table.players.length !== MAX_PLAYERS || !table.me) return []
  return table.players
    .filter(
      p =>
        !p.on && p.id !== table.me && (between(table) || !seatOf(table, p.id))
    )
    .map(p => p.id)
}

export function PlaceActions({
  room,
  onLost
}: {
  room: Room
  onLost: () => void
}) {
  const layout = useLayout()
  const words = useWords().room
  const now = useTable(s => s)
  if (!now.table || now.quiet || now.trips.size || now.hand) return null
  return placesToFree(now.table).map(id => {
    const box = layout.seats[id].placeAction!
    return (
      <div
        className="place-action"
        key={id}
        style={{
          left: box.x,
          top: box.y,
          width: box.width,
          height: box.height,
          fontSize: box.height * 0.65
        }}
      >
        <Button
          look="light"
          onPress={async () => {
            if ((await room.say({ t: 'remove', id })) === 'lost') onLost()
          }}
        >
          {words.freeThisPlace}
        </Button>
      </div>
    )
  })
}
