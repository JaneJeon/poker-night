import { displayName, whyNot } from '../words/words.ts'
import { Label } from './Label.tsx'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'

/** A refused move leaves a plain word beside the chips it sent back. */
export function Refusal() {
  const { why: box } = useLayout().mine
  const words = useWords()
  const table = useTable(s => s.table)
  const why = useTable(s => s.why)
  if (!table || !why) return null
  const name = (id: string) =>
    displayName(words, table.players.find(p => p.id === id)?.name ?? '')
  const reason = whyNot(words, why, name)
  return (
    <Label box={box} plain={reason}>
      <span role="status">{reason}</span>
    </Label>
  )
}
