import { MAX_PLAYERS } from '../../engine.ts'
import type { Box } from '../layout/layout.ts'
import type { Say } from '../talk/talk.ts'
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
  onLost,
  onReturnWait,
  onReturnNotice
}: {
  room: Room
  onLost: () => void
  onReturnWait: (hand: number | null) => void
  onReturnNotice: (notice: string) => void
}) {
  const layout = useLayout()
  const words = useWords().room
  const now = useTable(s => s)
  if (!now.table || now.quiet || now.trips.size || now.hand) return null
  const table = now.table
  const speak = async (say: Say) => {
    const refusal = await room.say(say)
    if (refusal === 'lost') onLost()
    if (say.t === 'remove') {
      onReturnWait(refusal === 'returnwait' ? (table.hand?.no ?? null) : null)
      if (refusal !== 'lost')
        onReturnNotice(
          refusal === 'returnrefresh'
            ? words.returnRefresh
            : refusal === 'returnstale'
              ? words.returnStale
              : ''
        )
    }
  }
  const out =
    table.all && table.players.find(p => p.id === table.me && !p.chips)
  const otherOut = table.all && table.players.find(p => !p.chips)
  const restartAt = out || otherOut
  const resetBox = restartAt && layout.seats[restartAt.id]
  return (
    <>
      {placesToFree(table).map(id => (
        <PlaceAction
          key={id}
          box={layout.seats[id].placeAction!}
          onPress={() =>
            speak({
              t: 'remove',
              id,
              roomRevision: table.roomRevision,
              from: table.me ?? undefined,
              awaySince: table.returnAway?.[id],
              awayObservedAt: table.returnObservedAt
            })
          }
        >
          {words.freeThisPlace}
        </PlaceAction>
      ))}
      {resetBox && (
        <PlaceAction
          box={resetBox.outAction ?? resetBox.count}
          onPress={() => speak({ t: 'reset' })}
        >
          {words.startOver}
        </PlaceAction>
      )}
    </>
  )
}

function PlaceAction({
  box,
  onPress,
  children
}: {
  box: Box
  onPress: () => Promise<void>
  children: string
}) {
  return (
    <div
      className="place-action"
      style={{
        left: box.x,
        top: box.y,
        width: box.width,
        height: box.height,
        fontSize: box.height * 0.65
      }}
    >
      <Button look="light" onPress={onPress}>
        {children}
      </Button>
    </div>
  )
}
