import { displayName, whyNot } from '../words/words.ts'
import { Label } from './Label.tsx'
import { useLayout, useTable } from './context.ts'
import type { Written } from './written.ts'
import { useWords } from './words.ts'

/** A refused move leaves a plain word beside the chips it sent back. */
export function Refusal({ labels }: { labels: Written[] }) {
  const { mine, bigLetters } = useLayout()
  const words = useWords()
  const table = useTable(s => s.table)
  const why = useTable(s => {
    const offer = s.target?.offer
    return s.hand?.moved &&
      offer?.does === 'nothing' &&
      offer.why?.why === 'more to call'
      ? offer.why
      : s.why
  })
  if (!table || !why) return null
  const name = (id: string) =>
    displayName(words, table.players.find(p => p.id === id)?.name ?? '')
  const reason = whyNot(words, why, name)
  // On an upright phone the turn, count and first player share this line.
  const box = mine.why
  const x = bigLetters
    ? Math.max(
        box.x,
        ...labels
          .filter(w => w.y < box.y + box.height && w.y + w.height > box.y)
          .map(w => Math.ceil(w.x + w.width) + 6)
      )
    : box.x
  const room = { ...box, x, width: Math.max(1, box.x + box.width - x) }
  return (
    <Label box={room} plain={reason} wraps={bigLetters}>
      <span role="status">{reason}</span>
    </Label>
  )
}
