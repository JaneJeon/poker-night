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
import { useContext } from 'react'
import { paymentInHand } from '../state/target.ts'
import { paymentFor } from '../signs/wager.ts'
import { chipsIn, count, KINDS } from '../things/thing.ts'
import { CallPreview, useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './choices.css'

/** The buttons for what you could say right now. While you carry chips: what letting go would say. */
export function Choices({ say }: { say: (say: Say) => Promise<void> }) {
  const { x, y, width, height } = useLayout().buttons
  const words = useWords()
  const now = useTable(s => s)
  const peeking = now.hand?.grip.is === 'peek'
  const { show } = useContext(CallPreview)
  const combined = paymentInHand(now)
  const buttons = shown(now).map(({ says, hears, side }) => {
    const payment =
      now.table && (!now.hand || combined) && hears.t === 'act'
        ? paymentFor(
            now.table,
            hears.move,
            combined ?? count(chipsIn(now.things, 'cloth'))
          )
        : undefined
    const onPressChange =
      payment?.kind === 'call'
        ? (pressed: boolean) => {
            const ids = pressed
              ? KINDS.flatMap((kind, i) =>
                  chipsIn(now.things, `stacks:${now.table!.me}`, kind)
                    .sort((a, b) => b.spot - a.spot)
                    .slice(0, payment.extra[i])
                    .map(c => c.id)
                )
              : []
            show(ids)
          }
        : undefined
    return {
      payment,
      onPressChange,
      says:
        says.is === 'exchange' && says.name
          ? { ...says, name: displayName(words, says.name) }
          : says,
      side,
      onPress: () => say(hears)
    }
  })
  return (
    <div
      className="buttons"
      data-preview={!!now.released || (!peeking && !!now.hand?.moved)}
      data-paying={!!combined}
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
