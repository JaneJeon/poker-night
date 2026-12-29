import { createContext, useContext } from 'react'
import { useStore } from 'zustand'
import type { Layout } from '../layout/layout.ts'
import type { PlayedTable } from './play.ts'
import type { TableState } from './state.ts'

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
  useStore(useHere().table, select)
