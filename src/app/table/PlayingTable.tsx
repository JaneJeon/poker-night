import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { layoutFor, type Layout } from '../layout/layout.ts'
import { listen } from '../sound/listen.ts'
import { speaker } from '../sound/speaker.ts'
import { lowerPeek } from '../state/peek.ts'
import { takeSeat } from '../state/seat.ts'
import type { Hears, Say, Talk } from '../talk/talk.ts'
import { createTouch, type Pointer } from '../touch/touch.ts'
import { Choices } from './Choices.tsx'
import { useAttention } from './attention.ts'
import { useTableKeyboard } from './keyboard.ts'
import { useScreen } from './screen.ts'
import { seatedAround, Table } from './Table.tsx'

interface PlayingTableProps {
  /** Where the table is. */
  join: (hears: Hears) => Talk
  /** The table can't be reached, so there's nothing to say and nothing to take up. What lies there stays. */
  isLost?: boolean
  /** What's about the table as a whole, and may say something too. */
  children: (say: (say: Say) => Promise<void>) => ReactNode
}
/** A table you sit at: you hear what's said there, and your hand and your buttons say something back. */
export function PlayingTable({ join, isLost, children }: PlayingTableProps) {
  const screen = useScreen()
  const [{ table, arrive, say }] = useState(() => takeSeat(join))
  useEffect(arrive, [arrive])
  useTableKeyboard(table, isLost)
  useAttention(table)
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
    return () => document.removeEventListener('visibilitychange', lookAway)
  }, [table, touch])

  return (
    <Table
      table={table}
      screen={screen}
      onPointerDown={e => {
        if (
          isLost ||
          e.button ||
          (e.target instanceof Element && e.target.closest('button'))
        )
          return
        const holds = touch.down(pointer(e))
        if (holds) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => {
        if (!isLost) touch.move(pointer(e))
      }}
      onPointerUp={e => {
        if (isLost) touch.cancel(e.pointerId)
        else touch.up(pointer(e))
      }}
      onPointerCancel={e => touch.cancel(e.pointerId)}
      onLostPointerCapture={e => touch.cancel(e.pointerId)}
      onContextMenu={e => e.preventDefault()}
    >
      {!isLost && <Choices say={say} />}
      {children(say)}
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
