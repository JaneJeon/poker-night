import { useMemo, type ComponentProps } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { layoutFor, type Screen } from '../layout/layout.ts'
import type { Said } from '../things/said.ts'
import { TableContext, type AtTable } from './context.ts'
import { Labels } from './Labels.tsx'
import { Refusal } from './Refusal.tsx'
import { Outlines } from './Outlines.tsx'
import type { PlayedTable } from '../state/play.ts'
import { Things } from './Things.tsx'
import './table.css'

interface TableProps extends ComponentProps<'main'> {
  table: PlayedTable
  screen: Screen
}
/** One table on a screen of this size, seen by whoever sits at the bottom. */
export function Table({ table, screen, children, ...rest }: TableProps) {
  const { width, height } = screen
  const people = useStore(
    table.store,
    useShallow(s => seatedAround(s.table))
  )
  const here = useMemo((): AtTable | null => {
    if (!people.length) return null
    return { table, layout: layoutFor({ width, height }, people) }
  }, [table, people, width, height])
  return (
    <main className="cloth" style={{ width, height }} {...rest}>
      {here && (
        <TableContext value={here}>
          <Outlines />
          <Labels />
          <Refusal />
          <Things />
          {children}
        </TableContext>
      )}
    </main>
  )
}

/** Everybody at the table, clockwise, starting with you. */
export function seatedAround(said: Said | null) {
  if (!said) return []
  const ids = said.players.map(p => p.id)
  const you = Math.max(0, ids.indexOf(said.me ?? ''))
  return [...ids.slice(you), ...ids.slice(0, you)]
}
