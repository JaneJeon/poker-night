import { useMemo } from 'react'
import { Symbols } from '../draw/Symbols.tsx'
import { MOMENTS, moments, type MomentName } from '../situations/moments.ts'
import { createTable } from '../state/play.ts'
import { Table } from '../table/Table.tsx'
import type { Said } from '../things/said.ts'
import './gallery.css'

const SCREENS = {
  phone: { width: 440, height: 728 },
  laptop: { width: 1040, height: 728 }
}
export type ScreenName = keyof typeof SCREENS

/** Every moment of an evening side by side, on one kind of screen. */
export function Gallery({ screen }: { screen: ScreenName }) {
  const found = useMemo(() => moments(), [])
  return (
    <>
      <Symbols />
      <div className="gallery">
        {MOMENTS.map(name => (
          <Still
            key={name}
            name={name}
            said={found.get(name)!}
            screen={screen}
          />
        ))}
      </div>
    </>
  )
}

interface StillProps {
  name: MomentName
  said: Said
  screen: ScreenName
}
function Still({ name, said, screen }: StillProps) {
  const table = useMemo(() => {
    const still = createTable()
    still.hear(said)
    return still
  }, [said])
  return (
    <figure>
      <figcaption>{name}</figcaption>
      <Table table={table} screen={SCREENS[screen]} />
    </figure>
  )
}
