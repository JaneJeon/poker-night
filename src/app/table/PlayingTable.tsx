import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode
} from 'react'
import { useStore } from 'zustand'
import { layoutFor, type Layout } from '../layout/layout.ts'
import { listen } from '../sound/listen.ts'
import { speaker } from '../sound/speaker.ts'
import { lowerPeek } from '../state/peek.ts'
import { takeSeat } from '../state/seat.ts'
import type { Hears, Say, Talk } from '../talk/talk.ts'
import { createTouch, type Pointer } from '../touch/touch.ts'
import { CallPreview } from './context.ts'
import { Choices } from './Choices.tsx'
import { useAttention } from './attention.ts'
import { useTableKeyboard } from './keyboard.ts'
import { readScreen, useScreen } from './screen.ts'
import { seatedAround, Table } from './Table.tsx'

interface PlayingTableProps {
  /** Where the table is. */
  join: (hears: Hears) => Talk
  /** What's about the table as a whole, and may say something too. */
  children: (say: (say: Say) => Promise<void>) => ReactNode
}
/** A table you sit at: you hear what's said there, and your hand and your buttons say something back. */
export function PlayingTable({ join, children }: PlayingTableProps) {
  const screen = useScreen()
  const [extra, show] = useState<string[]>([])
  const [{ table, arrive, say }] = useState(() => takeSeat(join))
  useEffect(arrive, [arrive])
  useTableKeyboard(table)
  useAttention(table)
  const layout = useCallback(
    (): Layout =>
      layoutFor(readScreen(), seatedAround(table.store.getState().table)),
    [table]
  )
  const touch = useMemo(
    () => createTouch({ table, layout, say: s => void say(s) }),
    [table, layout, say]
  )
  useLayoutEffect(() => touch.watch(), [touch])
  useLayoutEffect(() => touch.redraw(), [touch, screen])
  useEffect(() => listen(table.store, layout, speaker), [table, layout])
  const cursor = useStore(table.store, s =>
    s.hand?.by === 'mouse' ? 'grabbing' : s.hover ? 'grab' : undefined
  )

  useEffect(() => {
    function putDownPeek() {
      touch.clearHover()
      lowerPeek(table.store)
    }
    function lookAway() {
      if (!document.hidden) return
      putDownPeek()
      const hand = table.store.getState().hand
      if (hand) touch.cancel(hand.pointer)
    }
    document.addEventListener('visibilitychange', lookAway)
    window.addEventListener('pagehide', putDownPeek)
    return () => {
      document.removeEventListener('visibilitychange', lookAway)
      window.removeEventListener('pagehide', putDownPeek)
    }
  }, [table, touch])

  return (
    <CallPreview value={{ extra, show }}>
      <Table
        table={table}
        screen={screen}
        data-cursor={cursor}
        onPointerDown={e => {
          if (e.button) return
          if (notCloth(e.target)) return touch.clearHover()
          const holds = touch.down(pointer(e))
          if (holds) e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e => {
          if (!table.store.getState().hand && notCloth(e.target))
            touch.clearHover()
          else touch.move(pointer(e))
        }}
        onPointerLeave={() => touch.clearHover()}
        onPointerUp={e => touch.up(pointer(e))}
        onPointerCancel={e => touch.cancel(e.pointerId)}
        onLostPointerCapture={e => touch.cancel(e.pointerId)}
        onContextMenu={e => e.preventDefault()}
      >
        <Choices say={say} />
        {children(say)}
      </Table>
    </CallPreview>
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

const notCloth = (target: EventTarget) =>
  target instanceof Element &&
  !!target.closest('button, a, input, [role=dialog], .label')
