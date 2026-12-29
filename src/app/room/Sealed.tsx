import type { RoomWords } from '../words/room-words.ts'
import { LanguageSwitch, type Language } from './Language.tsx'
import { Paper, type PaperLine } from './Paper.tsx'
import { Way } from './Title.tsx'
import './room.css'

export interface SealedProps {
  words: RoomWords
  language: Language
  onLanguage: (language: Language) => void
  /** The paper as it was sealed. It never changes again. */
  lines: PaperLine[]
  /** On to the one new room, the same for everybody who follows this link. */
  onPlayAgain: () => void | Promise<void>
  onLeave: () => void | Promise<void>
}

/** A room that is over: how it ended, and the one way on. */
export function Sealed(props: SealedProps) {
  const { words } = props
  return (
    <main className="entry-cloth">
      <div className="room sealed">
        <h1>{words.itsOver}</h1>
        <Paper words={words} heading={words.won} lines={props.lines} />
        <div className="ways">
          <Way look="goes on" onPress={props.onPlayAgain}>
            {words.playAgain}
          </Way>
          <Way look="dark" onPress={props.onLeave}>
            {words.leave}
          </Way>
        </div>
        <LanguageSwitch
          language={props.language}
          onLanguage={props.onLanguage}
        />
      </div>
    </main>
  )
}
