import { useShallow } from 'zustand/react/shallow'
import { buttons, type Button as Sayable } from '../signs/buttons.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { useLayout, useTable } from './context.ts'
import './buttons.css'

const LOOKS = { left: 'dark', middle: 'goes on', right: 'light' } as const

/** What you could say right now, each always in the same place. */
export function Buttons({ say }: { say: (say: Say) => Promise<void> }) {
  const { buttons: box } = useLayout()
  const now = useTable(
    useShallow(({ table, quiet, things }) => ({ table, quiet, things }))
  )
  const { x, y, width, height } = box
  return (
    <div
      className="buttons"
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      {buttons(now).map(b => (
        <div key={`${b.is} ${b.n}`} data-side={b.side}>
          <Button look={LOOKS[b.side]} onPress={() => say(b.says)}>
            {text(b)}
          </Button>
        </div>
      ))}
    </div>
  )
}

const WORDS: Record<Sayable['is'], string> = {
  deal: 'Deal',
  'next hand': 'Next hand',
  show: 'Show these two',
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise to',
  'all in': 'All in',
  exchange: 'Exchange'
}
const text = (b: Sayable) => [WORDS[b.is], b.n].filter(Boolean).join(' ')
