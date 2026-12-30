import { useMemo, type ComponentProps } from 'react'
import { useStore } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { freePlace, layoutFor, type Screen } from '../layout/layout.ts'
import { MAX_PLAYERS } from '../../engine.ts'
import type { Said } from '../things/said.ts'
import { TableContext, type AtTable } from './context.ts'
import { FreePlaces } from './FreePlaces.tsx'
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

/** Where you'd sit, while you stand at the door. */
const NEXT_PLACE = 'door'

/** Everybody at the table, clockwise, starting with you. Until the first hand all four places are there, taken or not, so nobody moves when
 * somebody sits down. From then on there are only the people who play. */
export function seatedAround(said: Said | null) {
  if (!said) return []
  const ids = said.players.map(p => p.id)
  if (!said.me) ids.push(NEXT_PLACE)
  if (!said.hands && !said.hand)
    while (ids.length < MAX_PLAYERS) ids.push(freePlace(ids.length))
  const you = ids.indexOf(said.me ?? NEXT_PLACE)
  return [...ids.slice(you), ...ids.slice(0, you)]
}
