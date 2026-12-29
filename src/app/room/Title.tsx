import { Case } from './Case.tsx'
import { Button } from '../ui/Button.tsx'
import type { RoomWords } from '../words/room-words.ts'
import { LanguageSwitch, type Language } from './Language.tsx'
import './room.css'

/** A room this device has a place in. */
export interface YourRoom {
  key: string
  /** Who else sits there. */
  names: string[]
  /** The room has ended and its paper can still be read. */
  over?: boolean
}

export interface TitleProps {
  words: RoomWords
  language: Language
  onLanguage: (language: Language) => void
  /** The newest first. */
  rooms: YourRoom[]
  /** The link you followed led to a room that isn't there. */
  roomIsGone?: boolean
  roomIsBusy?: boolean
  notice?: string
  onOpen: (key: string) => void | Promise<void>
  onMake: () => void | Promise<void>
  onSinglePlayer: () => void | Promise<void>
}

/** Where you start: back to a room you have a place in, a new room, or single player. */
export function Title(props: TitleProps) {
  const { words, rooms } = props
  const [newest, ...older] = rooms.filter(room => !room.over)
  const past = rooms.filter(room => room.over)
  return (
    <main className="entry-cloth title-screen">
      <section className="title-case">
        <header className="case-heading">
          <h1>{words.title}</h1>
          <LanguageSwitch
            language={props.language}
            onLanguage={props.onLanguage}
          />
        </header>
        <Case />
      </section>
      <section className="title-choices">
        {props.roomIsGone && (
          <p className="notice" role="alert">
            {words.roomIsGone}
          </p>
        )}
        {props.roomIsBusy && (
          <p className="notice" role="alert">
            {words.roomIsBusy}
          </p>
        )}
        {props.notice && (
          <p className="notice" role="alert">
            {props.notice}
          </p>
        )}
        <div className="ways">
          {newest && (
            <Way look="goes on" onPress={() => props.onOpen(newest.key)}>
              {nameOf(words, newest)}
            </Way>
          )}
          {older.map(room => (
            <Way
              key={room.key}
              look="dark"
              onPress={() => props.onOpen(room.key)}
            >
              {nameOf(words, room)}
            </Way>
          ))}
          <Way look={newest ? 'dark' : 'goes on'} onPress={props.onMake}>
            {words.makeRoom}
          </Way>
          <Way look="dark" onPress={props.onSinglePlayer}>
            {words.singlePlayer}
          </Way>
          {past.map(room => (
            <Way
              key={room.key}
              look="light"
              onPress={() => props.onOpen(room.key)}
            >
              {room.names.length
                ? `${room.names.join(', ')} · ${words.roomResults}`
                : words.roomResults}
            </Way>
          ))}
        </div>
      </section>
    </main>
  )
}

const nameOf = (words: RoomWords, room: YourRoom) =>
  room.names.length ? words.backTo(room.names) : words.backToYourRoom

/** One way on from here, as a button of the usual height. */
export function Way(props: React.ComponentProps<typeof Button>) {
  return (
    <div className="way">
      <Button {...props} />
    </div>
  )
}
