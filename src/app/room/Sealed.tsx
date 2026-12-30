import type { ComponentProps } from 'react'
import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'
import { TextButton } from '../ui/TextButton.tsx'
import { signed } from '../words/room-words.ts'
import { LanguageSwitch } from './Language.tsx'
import { Trouble, type TroubleProps } from './Trouble.tsx'
import './sealed.css'

interface SealedProps
  extends TroubleProps, ComponentProps<typeof LanguageSwitch> {
  /** How far each person ended up or down. It never changes again. */
  lines: { name: string; net: number }[]
  /** On to the one new room, the same for everybody who follows this link. */
  onPlayAgain: () => void | Promise<void>
  onLeave: () => void | Promise<void>
}

/** A room that is over: how it ended, as plain text on the cloth, and the one way on. */
export function Sealed(props: SealedProps) {
  const words = useWords().room
  const best = [...props.lines].sort((a, b) => b.net - a.net)
  return (
    <div className="ending">
      <p className="ending-heading">
        <span>{words.itsOver}</span>
        <span>{words.won}</span>
      </p>
      <ul>
        {best.map(line => (
          <li key={line.name}>
            <span>{line.name}</span>
            <b>{signed(line.net)}</b>
          </li>
        ))}
      </ul>
      <Trouble isLost={props.isLost} refusal={props.refusal} />
      <Button
        look="goes on"
        isDisabled={props.isLost}
        onPress={props.onPlayAgain}
      >
        {words.playAgain}
      </Button>
      <div className="ending-foot">
        <LanguageSwitch
          language={props.language}
          onLanguage={props.onLanguage}
        />
        <TextButton onPress={props.onLeave}>{words.leave}</TextButton>
      </div>
    </div>
  )
}
