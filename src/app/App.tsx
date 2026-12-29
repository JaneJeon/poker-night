import { useMemo, useSyncExternalStore } from 'react'
import { Symbols } from './draw/Symbols.tsx'
import { PlayingTable } from './table/PlayingTable.tsx'
import { practice } from './talk/practice.ts'

/** The practice table, on the whole window. */
export function App() {
  const width = useWindow(() => innerWidth)
  const height = useWindow(() => innerHeight)
  const screen = useMemo(() => ({ width, height }), [width, height])
  return (
    <>
      <Symbols />
      <PlayingTable join={practice} screen={screen} />
    </>
  )
}

const useWindow = (read: () => number) => useSyncExternalStore(onResize, read)
function onResize(changed: () => void) {
  addEventListener('resize', changed)
  return () => removeEventListener('resize', changed)
}
