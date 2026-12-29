import { useShallow } from 'zustand/react/shallow'
import { buttons } from '../signs/buttons.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { onButton } from '../words/words.ts'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './buttons.css'

const LOOKS = { left: 'dark', middle: 'goes on', right: 'light' } as const

/** What you could say right now, each always in the same place. */
export function Buttons({ say }: { say: (say: Say) => Promise<void> }) {
  const { buttons: box } = useLayout()
  const words = useWords()
  const now = useTable(
    useShallow(({ table, quiet, things }) => ({ table, quiet, things }))
  )
  const name = (id: string) =>
    now.table?.players.find(p => p.id === id)?.name ?? ''
  const { x, y, width, height } = box
  return (
    <div
      className="buttons"
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      {buttons(now).map(b => (
        <div key={`${b.is} ${b.n}`} data-side={b.side}>
          <Button look={LOOKS[b.side]} onPress={() => say(b.says)}>
            {onButton(words, b, name)}
          </Button>
        </div>
      ))}
    </div>
  )
}
