import {
  choices,
  dropChoice,
  exchangeChoice,
  type Choice
} from '../signs/choices.ts'
import type { TableState } from '../state/state.ts'
import type { Say } from '../talk/talk.ts'
import { displayName } from '../words/words.ts'
import { ButtonBar } from './ButtonBar.tsx'
import { useTable } from './context.ts'
import { useWords } from './words.ts'

/** The buttons for what you could say right now. While you carry chips: what letting go would say. */
export function Choices({ say }: { say: (say: Say) => Promise<void> }) {
  const words = useWords()
  const now = useTable(s => s)
  const buttons = shown(now).map(({ says, hears, side }) => ({
    says:
      says.is === 'exchange' && says.name
        ? { ...says, name: displayName(words, says.name) }
        : says,
    side,
    onPress: () => say(hears)
  }))
  return (
    <ButtonBar
      buttons={buttons}
      isWaiting={!!now.hand || !!now.released || now.said}
      isPreview={!!now.released || !!now.hand?.moved}
    />
  )
}

function shown(now: TableState): Choice[] {
  if (now.released) return [exchangeChoice(now.table!, now.released.says)]
  if (!now.hand?.moved) return choices(now)
  const preview = dropChoice(now)
  return preview ? [preview] : []
}
