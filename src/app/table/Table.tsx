import { useMemo, type ComponentProps } from 'react'
import { useStore } from 'zustand'
import { layoutFor, type Screen } from '../layout/layout.ts'
import type { Said } from '../things/said.ts'
import { TableContext, type AtTable } from './context.ts'
import { Labels } from './Labels.tsx'
import { Refusal } from './Refusal.tsx'
import { Outlines } from './Outlines.tsx'
import type { PlayedTable } from '../state/play.ts'
import { Things } from './Things.tsx'
import { FreePlaces } from './FreePlaces.tsx'
import './table.css'

interface TableProps extends ComponentProps<'main'> {
  table: PlayedTable
  screen: Screen
}
/** One table on a screen of this size, seen by whoever sits at the bottom. */
export function Table({ table, screen, children, ...rest }: TableProps) {
  const { width, height } = screen
  // As text, because the list is made anew with every word from the table although the people stay the same.
  const people = useStore(table.store, s => seatedAround(s.table).join(' '))
  const here = useMemo((): AtTable | null => {
    if (!people) return null
    return { table, layout: layoutFor({ width, height }, people.split(' ')) }
  }, [table, people, width, height])
  return (
    <main className="cloth" style={{ width, height }} {...rest}>
      {here && (
        <TableContext value={here}>
          <FreePlaces />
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
  const places =
    !said.hand && !said.hands
      ? [
          ...ids,
          ...Array.from(
            { length: Math.max(0, 4 - ids.length) },
            (_, i) => `free:${ids.length + i}`
          )
        ]
      : ids
  const you = Math.max(0, places.indexOf(said.me ?? ''))
  return [...places.slice(you), ...places.slice(0, you)]
}
