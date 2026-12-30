import {
  buttons,
  dropButton,
  exchangeButton,
  type Button as ShownButton
} from '../signs/buttons.ts'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import type { TableState } from '../state/state.ts'
import { KINDS } from '../things/thing.ts'
import type { Chips } from '../../engine.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { displayName, onButton } from '../words/words.ts'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './buttons.css'

const LOOKS = { left: 'dark', middle: 'goes on', right: 'light' } as const

/** What you could say right now, each always in the same place. While you carry chips: what letting go would say. */
export function Buttons({ say }: { say: (say: Say) => Promise<void> }) {
  const { x, y, width, height } = useLayout().buttons
  const words = useWords()
  const now = useTable(s => s)
  const name = (id: string) =>
    displayName(words, now.table?.players.find(p => p.id === id)?.name ?? '')
  const isPreview = !!now.released || (!!now.hand?.moved && !!dropButton(now))
  return (
    <div
      className="buttons"
      data-preview={isPreview}
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      {shown(now).map(b => (
        <div key={`${b.is} ${b.n}`} data-side={b.side}>
          <Button
            look={LOOKS[b.side]}
            isDisabled={!!now.hand || !!now.released}
            onPress={() => say(b.says)}
          >
            {b.exchange ? (
              <ExchangeWords button={b} label={onButton(words, b, name)} />
            ) : (
              onButton(words, b, name)
            )}
          </Button>
        </div>
      ))}
    </div>
  )
}

function shown(now: TableState): ShownButton[] {
  if (now.released) return [exchangeButton(now.released.says)]
  if (!now.hand?.moved) return buttons(now)
  const preview = dropButton(now)
  return preview ? [preview] : []
}

function ExchangeWords({
  button,
  label
}: {
  button: ShownButton
  label: string
}) {
  const exchange = button.exchange!
  return (
    <span className="exchange-words">
      <span>{label}</span>
      <span className="exchange-pair">
        <ChipExamples chips={exchange.give} />
        <span aria-hidden="true">→</span>
        <ChipExamples chips={exchange.get} />
      </span>
    </span>
  )
}
function ChipExamples({ chips }: { chips: Chips }) {
  return (
    <span className="exchange-chips">
      {KINDS.map((kind, i) =>
        chips[i] > 0 ? (
          <span key={kind} className="chip-example">
            {chips[i]}
            <ChipPicture kind={kind} turn={0} shadow={false} />
          </span>
        ) : null
      )}
    </span>
  )
}
