import { useContext, useRef } from 'react'
import {
  buttons,
  dropButton,
  exchangeButton,
  type Button as ShownButton
} from '../signs/buttons.ts'
import { blockedDeal } from '../signs/lit.ts'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { KINDS } from '../things/thing.ts'
import { canDealFromView } from '../things/said.ts'
import type { Chips } from '../../engine.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { displayName, onButton, whyNot } from '../words/words.ts'
import { TableContext, useLayout, useTable } from './context.ts'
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
  const played = useContext(TableContext)!.table
  const pressed = useRef<{ say: Say; exchangePress: number } | null>(null)
  const name = (id: string) =>
    displayName(words, now.table?.players.find(p => p.id === id)?.name ?? '')
  const { x, y, width, height } = box
  const preview = dropButton(now)
  const refusal = blockedDeal(now)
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
              const request = action?.say ?? b.says
              if (request.t === 'deal') {
                const current = played.store.getState().table
                if (!current || !canDealFromView(current)) return
              }
              return say(
                request,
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
      {refusal && (
        <span className="blocked-action" data-side="middle" role="status">
          {whyNot(words, refusal, name)}
        </span>
      )}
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
