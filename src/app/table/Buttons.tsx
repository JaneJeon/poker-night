import { useEffect, useState } from 'react'
import { worth, type Chips } from '../../engine.ts'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { placeOf, type Saying, type TableButton } from '../signs/buttons.ts'
import { KINDS } from '../things/thing.ts'
import { Button } from '../ui/Button.tsx'
import { onButton, type Said } from '../words/button-words.ts'
import { useWords } from './words.ts'
import './buttons.css'

const LOOKS = {
  left: 'dark',
  middle: 'goes on',
  right: 'light',
  whole: 'goes on'
} as const

interface ButtonsProps {
  buttons: TableButton[]
  /** You have said something, and the table hasn't answered. Until it has, nothing else can be said. */
  isWaiting: boolean
}

/** What you could say right now, each always in the same place. */
export function Buttons({ buttons, isWaiting }: ButtonsProps) {
  return buttons.map(button => (
    <Place key={placeOf(button)} button={button} isWaiting={isWaiting} />
  ))
}

function Place({
  button: { says, side, onPress, payment, onPressChange },
  isWaiting
}: {
  button: TableButton
  isWaiting: boolean
}) {
  const isNew = useIsNew()
  const words = useWords()
  const price =
    payment?.kind === 'raise'
      ? words.payment(payment.pay)
      : payment?.kind === 'call' && payment.picked && worth(payment.extra)
        ? words.partCall(payment.picked, worth(payment.extra))
        : null
  return (
    <div
      className="button-place"
      data-side={side}
      data-max={'max' in says ? says.max : undefined}
    >
      {/* With other words it's another button, so a press that began on the old one is over. */}
      <Button
        key={JSON.stringify([says, payment])}
        look={LOOKS[side]}
        shortcut={side === 'left' ? 'F' : side === 'right' ? 'A' : 'Space'}
        isDisabled={isNew || isWaiting}
        onPressChange={onPressChange}
        onPress={onPress}
      >
        {price ? (
          <span className="priced-action">
            <Words says={says} />
            <small>{price}</small>
          </span>
        ) : (
          <Words says={says} />
        )}
      </Button>
    </div>
  )
}

/** Nobody means to press a button that has only just come up under their finger. */
const TOO_NEW = 350
function useIsNew() {
  const [isNew, setIsNew] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setIsNew(false), TOO_NEW)
    return () => clearTimeout(timer)
  }, [])
  return isNew
}

function Words({ says }: { says: Saying }) {
  const said = onButton(useWords().button, says)
  if (says.is !== 'exchange')
    return (
      <span>
        <Amounts said={said} />
      </span>
    )
  return (
    <span className="exchange">
      <span>{said}</span>
      <span className="for-what">
        <Examples chips={says.give} />
        <span>→</span>
        <Examples chips={says.get} />
      </span>
    </span>
  )
}

/** Every amount counts white chips, so a white chip stands behind it. */
function Amounts({ said }: { said: Said }) {
  if (typeof said === 'string') return said
  return said.map((part, i) =>
    typeof part === 'number' ? (
      <span key={i} className="amount">
        {part}
        <svg className="u" viewBox="-52 -52 104 104" aria-hidden="true">
          <use href="#chip" x="-50" y="-50" width="100" height="100" />
        </svg>
      </span>
    ) : (
      part
    )
  )
}

function Examples({ chips }: { chips: Chips }) {
  return KINDS.map((kind, i) =>
    chips[i] ? (
      <span key={kind} className="chips">
        {chips[i] > 1 && chips[i]}
        <ChipPicture kind={kind} turn={0} shadow={false} />
      </span>
    ) : null
  )
}
