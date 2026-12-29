import { useContext, useRef } from 'react'
import {
  buttons,
  dropButton,
  exchangeButton,
  type Button as ShownButton
} from '../signs/buttons.ts'
import { blockedDeal } from '../signs/lit.ts'
import { blockedCommitment } from '../signs/commitment.ts'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { KINDS } from '../things/thing.ts'
import { canDealFromView } from '../things/said.ts'
import { worth, type Chips } from '../../engine.ts'
import type { Say } from '../talk/talk.ts'
import { Button } from '../ui/Button.tsx'
import { displayName, onButton, whyNot } from '../words/words.ts'
import { TableContext, useLayout, useTable } from './context.ts'
import { useWords } from './words.ts'
import './buttons.css'

const LOOKS = { left: 'dark', middle: 'goes on', right: 'light' } as const
const buttonKey = (b: ShownButton, exchangePress: number) =>
  `${b.is} ${b.n} ${b.is === 'exchange' ? exchangePress : ''}${b.closing ? JSON.stringify(b.closing) : ''}`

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
  const pressed = useRef<{
    key: string
    say: Say
    exchangePress?: number
  } | null>(null)
  const name = (id: string) =>
    displayName(words, now.table?.players.find(p => p.id === id)?.name ?? '')
  const { x, y, width, height } = box
  const preview = dropButton(now)
  const refusal = blockedDeal(now) ?? blockedCommitment(now)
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
        <div key={buttonKey(b, now.exchangePress)} data-side={b.side}>
          <Button
            look={LOOKS[b.side]}
            isDisabled={!!now.hand || !!waiting}
            onPressStart={() => {
              pressed.current =
                b.says.t === 'exchange' ||
                (b.says.t === 'act' && b.says.move.k === 'raise') ||
                b.closing
                  ? {
                      key: buttonKey(b, now.exchangePress),
                      say: b.says,
                      ...(b.says.t === 'exchange'
                        ? { exchangePress: now.exchangePress }
                        : {})
                    }
                  : null
            }}
            onPress={() => {
              const action =
                pressed.current?.key === buttonKey(b, now.exchangePress)
                  ? pressed.current
                  : null
              pressed.current = null
              const request = action?.say ?? b.says
              if (request.t === 'deal') {
                const current = played.store.getState().table
                if (!current || !canDealFromView(current)) return
              }
              if (
                (request.t === 'act' && request.move.k === 'raise') ||
                b.closing
              ) {
                const current = played.store.getState()
                if (
                  current.said ||
                  current.hand ||
                  (current.pendingExchange &&
                    !current.pendingExchange.uncertain)
                )
                  return
                // The exact amount and source offered during the press must still be what can be said.
                if (
                  !buttons(current).some(
                    other =>
                      (!b.closing ||
                        buttonKey(other, current.exchangePress) ===
                          buttonKey(b, now.exchangePress)) &&
                      JSON.stringify(other.says) === JSON.stringify(request)
                  )
                ) {
                  played.store.setState({ why: { why: 'table changed' } })
                  return
                }
              }
              return say(
                request,
                action?.exchangePress ??
                  (b.says.t === 'exchange' ? now.exchangePress : undefined)
              )
            }}
          >
            {b.closing ? (
              <span className="closing-call-words">
                <span>{onButton(words, b, name)}</span>
                <span className="closing-exchange">
                  <span>{words.closingPile}</span>
                  <ChipExamples chips={b.closing.give} />
                  <span aria-hidden="true">→</span>
                  <ChipExamples chips={b.closing.get} />
                </span>
                <small>{words.closingBack(worth(b.closing.back))}</small>
              </span>
            ) : b.exchange ? (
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
