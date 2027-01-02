import { createContext, useContext } from 'react'
import { useStore as useZustand } from 'zustand'
import type { Layout } from '../layout/layout.ts'
import type { PlayedTable } from '../state/play.ts'
import type { TableState } from '../state/state.ts'

export const CallPreview = createContext<{
  extra: string[]
  show: (ids: string[]) => void
}>({ extra: [], show: () => {} })

export interface AtTable {
  table: PlayedTable
  layout: Layout
}
export const TableContext = createContext<AtTable | null>(null)

function useHere() {
  const here = useContext(TableContext)
  if (!here) throw new Error('This belongs inside a <Table>')
  return here
}
export const useLayout = () => useHere().layout
export const useTable = <T>(select: (s: TableState) => T): T =>
  useZustand(useHere().table.store, select)
