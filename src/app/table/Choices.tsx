import {
  choices,
  dropChoice,
  exchangeChoice,
  type Choice
} from '../signs/choices.ts'
import type { TableState } from '../state/state.ts'
import type { Say } from '../talk/talk.ts'
import { displayName } from '../words/words.ts'
import { Buttons } from './Buttons.tsx'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './choices.css'

/** The buttons for what you could say right now. While you carry chips: what letting go would say. */
export function Choices({ say }: { say: (say: Say) => Promise<void> }) {
  const { x, y, width, height } = useLayout().buttons
  const words = useWords()
  const now = useTable(s => s)
  const peeking = now.hand?.grip.is === 'peek'
  const buttons = shown(now).map(({ says, hears, side }) => ({
    says:
      says.is === 'exchange' && says.name
        ? { ...says, name: displayName(words, says.name) }
        : says,
    side,
    onPress: () => say(hears)
  }))
  return (
    <div
      className="buttons"
      data-preview={!!now.released || (!peeking && !!now.hand?.moved)}
      data-peeking={peeking}
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      <Buttons buttons={buttons} isWaiting={!!now.hand || !!now.released} />
    </div>
  )
}

function shown(now: TableState): Choice[] {
  if (now.released) return [exchangeChoice(now.table!, now.released.says)]
  if (!now.hand?.moved || now.hand.grip.is === 'peek') return choices(now)
  const preview = dropChoice(now)
  return preview ? [preview] : []
}
