import { displayName, whyNot } from '../words/words.ts'
import { Label } from './Labels.tsx'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'

/** A refused move leaves a plain word beside the chips it sent back. */
export function Refusal() {
  const { width, height, mine } = useLayout()
  const words = useWords()
  const table = useTable(s => s.table)
  const why = useTable(s => s.why)
  if (!why || !table) return null
  const reason = whyNot(words, why, id =>
    displayName(words, table.players.find(p => p.id === id)?.name ?? '')
  )
  const count = mine.count
  const reserved = count.height * 2.4
  const laptop = width > height && height > 520
  const box = laptop
    ? {
        x: mine.stacks.x,
        y: mine.stacks.floor + 2,
        width: Math.max(count.height, count.x - mine.stacks.x),
        height: count.height
      }
    : { ...count, x: count.x + reserved, width: count.width - reserved }

  return (
    <Label box={box} plain={reason}>
      <span role="status">{reason}</span>
    </Label>
  )
}
