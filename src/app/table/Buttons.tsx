import { useRef } from 'react'
import {
  buttons,
  dropButton,
  exchangeButton,
  type Button as ShownButton
} from '../signs/buttons.ts'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { KINDS } from '../things/thing.ts'
import type { Chips } from '../../engine.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { displayName, onButton } from '../words/words.ts'
import { useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './buttons.css'

const LOOKS = { left: 'dark', middle: 'goes on', right: 'light' } as const

/** What you could say right now, each always in the same place. */
export function Buttons({
  say
}: {
  say: (say: Say, exchangePress?: number) => Promise<void>
}) {
  const { buttons: box } = useLayout()
  const words = useWords()
  const now = useTable(s => s)
  const pressed = useRef<{ say: Say; exchangePress: number } | null>(null)
  const name = (id: string) =>
    displayName(words, now.table?.players.find(p => p.id === id)?.name ?? '')
  const { x, y, width, height } = box
  const preview = dropButton(now)
  const waiting = now.pendingExchange?.uncertain ? null : now.pendingExchange
  const displayed = waiting
    ? [exchangeButton(waiting.quote)]
    : now.hand?.moved
      ? preview
        ? [preview]
        : []
      : buttons(now)
  return (
    <div
      className="buttons"
      data-preview={!!preview}
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      {displayed.map(b => (
        <div
          key={`${b.is} ${b.n} ${b.is === 'exchange' ? now.exchangePress : ''}`}
          data-side={b.side}
        >
          <Button
            look={LOOKS[b.side]}
            isDisabled={!!now.hand || !!waiting}
            onPressStart={() => {
              pressed.current =
                b.says.t === 'exchange'
                  ? { say: b.says, exchangePress: now.exchangePress }
                  : null
            }}
            onPress={() => {
              const action = b.says.t === 'exchange' ? pressed.current : null
              pressed.current = null
              return say(
                action?.say ?? b.says,
                action?.exchangePress ??
                  (b.says.t === 'exchange' ? now.exchangePress : undefined)
              )
            }}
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
