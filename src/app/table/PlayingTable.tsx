import { useEffect, useMemo, useState } from 'react'
import { layoutFor, type Layout, type Screen } from '../layout/layout.ts'
import type { Hears, Talk } from '../talk/talk.ts'
import { createTouch, type Pointer } from '../touch/touch.ts'
import { Buttons } from './Buttons.tsx'
import { createTable } from './play.ts'
import { sayTo } from './say.ts'
import { seatedAround, Table } from './Table.tsx'

interface PlayingTableProps {
  /** Where the table is: a room on the server, or the practice table in the page. */
  join: (hears: Hears) => Talk
  screen: Screen
}
/** A table you sit at: it hears what's said there, and your hand and your buttons say something back. */
export function PlayingTable({ join, screen }: PlayingTableProps) {
  const [table] = useState(createTable)
  const [talk, setTalk] = useState<Talk | null>(null)
  useEffect(() => {
    const joined = join({
      said: said => table.hear(said, !document.hidden),
      refused: table.refuse
    })
    setTalk(joined)
    return () => {
      joined.leave()
      table.stop()
    }
  }, [join, table])

  const say = useMemo(() => talk && sayTo(table, talk), [table, talk])
  const touch = useMemo(() => {
    if (!say) return null
    const layout = (): Layout =>
      layoutFor(screen, seatedAround(table.store.getState().table))
    return createTouch({ table, layout, say })
  }, [table, say, screen])

  return (
    <Table
      table={table}
      screen={screen}
      onPointerDown={e => {
        if (e.button) return
        const holds = touch?.down(pointer(e))
        if (holds) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={e => touch?.move(pointer(e))}
      onPointerUp={e => touch?.up(pointer(e))}
      onPointerCancel={e => touch?.cancel(e.pointerId)}
      onContextMenu={e => e.preventDefault()}
    >
      {say && <Buttons say={say} />}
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
