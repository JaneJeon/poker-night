import { useMemo } from 'react'
import { layoutFor, type Screen } from '../layout/layout.ts'
import { TableContext, type AtTable } from './context.ts'
import type { PlayedTable } from './play.ts'
import { Labels } from './Labels.tsx'
import { Things } from './Things.tsx'
import { useStore } from 'zustand'
import './table.css'

/** One table on a screen of this size, seen by whoever sits at the bottom. */
export function Table({
  table,
  screen
}: {
  table: PlayedTable
  screen: Screen
}) {
  const { width, height } = screen
  // As text, because the list is made anew with every word from the table although the people stay the same.
  const people = useStore(table, s => aroundFromYou(s.table).join(' '))
  const here = useMemo((): AtTable | null => {
    if (!people) return null
    return { table, layout: layoutFor({ width, height }, people.split(' ')) }
  }, [table, people, width, height])
  return (
    <main className="cloth" style={{ width, height }}>
      {here && (
        <TableContext value={here}>
          <Labels />
          <Things />
        </TableContext>
      )}
    </main>
  )
}

function aroundFromYou(said: ReturnType<PlayedTable['getState']>['table']) {
  if (!said) return []
  const ids = said.players.map(p => p.id)
  const you = Math.max(0, ids.indexOf(said.me ?? ''))
  return [...ids.slice(you), ...ids.slice(0, you)]
}
