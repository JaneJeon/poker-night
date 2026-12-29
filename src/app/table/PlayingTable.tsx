import { useCallback, useEffect, useMemo, useState } from 'react'
import { layoutFor, type Layout, type Screen } from '../layout/layout.ts'
import { listen } from '../sound/listen.ts'
import { speaker } from '../sound/speaker.ts'
import { takeSeat } from '../state/seat.ts'
import type { Hears, Talk } from '../talk/talk.ts'
import { createTouch, type Pointer } from '../touch/touch.ts'
import { Buttons } from './Buttons.tsx'
import { seatedAround, Table } from './Table.tsx'

interface PlayingTableProps {
  /** Where the table is: a room on the server, or the practice table in the page. */
  join: (hears: Hears) => Talk
  screen: Screen
}
/** A table you sit at: you hear what's said there, and your hand and your buttons say something back. */
export function PlayingTable({ join, screen }: PlayingTableProps) {
  const [{ table, arrive, say }] = useState(() => takeSeat(join))
  useEffect(arrive, [arrive])
  const layout = useCallback(
    (): Layout => layoutFor(screen, seatedAround(table.store.getState().table)),
    [table, screen]
  )
  const touch = useMemo(
    () => createTouch({ table, layout, say: s => void say(s) }),
    [table, layout, say]
  )
  useEffect(() => listen(table.store, layout, speaker), [table, layout])

  return (
    <Table
      table={table}
      screen={screen}
      onPointerDown={e => {
        if (e.button) return
        const holds = touch.down(pointer(e))
        if (holds) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => touch.move(pointer(e))}
      onPointerUp={e => touch.up(pointer(e))}
      onPointerCancel={e => touch.cancel(e.pointerId)}
      onContextMenu={e => e.preventDefault()}
    >
      <Buttons say={say} />
    </Table>
  )
}
function pointer(e: React.PointerEvent): Pointer {
  const { left, top } = e.currentTarget.getBoundingClientRect()
  return {
    id: e.pointerId,
    by: e.pointerType === 'mouse' ? 'mouse' : 'finger',
    x: e.clientX - left,
    y: e.clientY - top
  }
}
