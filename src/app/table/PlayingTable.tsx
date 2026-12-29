import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { layoutFor, type Layout, type Screen } from '../layout/layout.ts'
import { listen } from '../sound/listen.ts'
import { speaker } from '../sound/speaker.ts'
import { lowerPeek } from '../state/peek.ts'
import { takeSeat } from '../state/seat.ts'
import type { Hears, Talk } from '../talk/talk.ts'
import { createTouch, type Pointer } from '../touch/touch.ts'
import { Buttons } from './Buttons.tsx'
import { useTableKeyboard } from './keyboard.ts'
import { seatedAround, Table } from './Table.tsx'

interface PlayingTableProps {
  /** Where the table is: a room on the server, or the practice table in the page. */
  join: (hears: Hears) => Talk
  screen: Screen
  lost?: boolean
  children?: ReactNode
}
/** A table you sit at: you hear what's said there, and your hand and your buttons say something back. */
export function PlayingTable({
  join,
  screen,
  lost,
  children
}: PlayingTableProps) {
  const [{ table, arrive, say }] = useState(() => takeSeat(join))
  useEffect(arrive, [arrive])
  useTableKeyboard(table, lost)
  const layout = useCallback(
    (): Layout => layoutFor(screen, seatedAround(table.store.getState().table)),
    [table, screen]
  )
  const touch = useMemo(
    () => createTouch({ table, layout, say: s => void say(s) }),
    [table, layout, say]
  )
  useEffect(() => listen(table.store, layout, speaker), [table, layout])

  useEffect(() => {
    function putDown() {
      const hand = table.store.getState().hand
      if (hand) touch.cancel(hand.pointer)
      lowerPeek(table.store)
    }
    function lookAway() {
      if (document.hidden) putDown()
    }
    document.addEventListener('visibilitychange', lookAway)
    if (lost) putDown()
    return () => document.removeEventListener('visibilitychange', lookAway)
  }, [table, touch, lost])

  return (
    <Table
      table={table}
      screen={screen}
      onPointerDown={e => {
        if (
          e.button ||
          lost ||
          (e.target instanceof Element && e.target.closest('button'))
        )
          return
        const holds = touch.down(pointer(e))
        if (holds) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => touch.move(pointer(e))}
      onPointerUp={e =>
        lost ? touch.cancel(e.pointerId) : touch.up(pointer(e))
      }
      onPointerCancel={e => touch.cancel(e.pointerId)}
      onLostPointerCapture={e => touch.cancel(e.pointerId)}
      onContextMenu={e => e.preventDefault()}
    >
      {!lost && <Buttons say={say} />}
      {children}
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
