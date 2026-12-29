import { useState } from 'react'
import { Form } from 'react-aria-components/Form'
import { Input, Label, TextField } from 'react-aria-components/TextField'
import { Button } from '../ui/Button.tsx'
import type { RoomWords } from '../words/room-words.ts'
import { Way } from './Title.tsx'
import { LanguageSwitch, type Language } from './Language.tsx'
import './room.css'

/** As long as a name can be and still be shown whole wherever it stands. */
export const NAME_LENGTH = 14

export interface AtTheDoor {
  id: string
  name: string
  here: boolean
}
export interface DoorProps {
  words: RoomWords
  language?: Language
  onLanguage?: (language: Language) => void
  initialName?: string
  notice?: string
  /** Who has a place in this room. */
  people: AtTheDoor[]
  /** A room has four places. */
  full: boolean
  /** The name you asked for is somebody's who is here. */
  nameIsTaken?: boolean
  onSitDown: (name: string) => void | Promise<void>
  /** You are this person, coming back on another device. */
  onThatsMe: (id: string) => void | Promise<void>
  onBack: () => void | Promise<void>
}

/** A room seen from outside: who sits there, whether there is a place for you, and the two ways in. Sitting down as a new person
 * and taking back your own place are kept apart, because they do different things. */
export function Door(props: DoorProps) {
  const { words, people } = props
  const [asked, setAsked] = useState<AtTheDoor | null>(null)
  const notHere = people.filter(p => !p.here)
  return (
    <main className="room door">
      {props.language && props.onLanguage && (
        <LanguageSwitch
          language={props.language}
          onLanguage={props.onLanguage}
        />
      )}
      {props.notice && (
        <p role="alert" className="notice">
          {props.notice}
        </p>
      )}
      <ul className="people">
        {people.map(p => (
          <li key={p.id}>
            <span className="name">{p.name}</span>
            {!p.here && <span className="tag">{words.away}</span>}
          </li>
        ))}
      </ul>
      {asked ? (
        <IsThatYou {...props} person={asked} onNo={() => setAsked(null)} />
      ) : (
        <>
          {props.full ? (
            <p className="notice">{words.allPlacesTaken}</p>
          ) : (
            <NewPerson {...props} />
          )}
          {notHere.length > 0 && (
            <section className="before">
              <h2>{words.wasHereBefore}</h2>
              <div className="ways">
                {notHere.map(p => (
                  <Way key={p.id} look="dark" onPress={() => setAsked(p)}>
                    {p.name}
                  </Way>
                ))}
              </div>
            </section>
          )}
          {(props.full || props.onLanguage) && (
            <Way look="dark" onPress={props.onBack}>
              {words.leave}
            </Way>
          )}
        </>
      )}
    </main>
  )
}

function NewPerson({ words, nameIsTaken, onSitDown, initialName }: DoorProps) {
  const [name, setName] = useState(initialName ?? '')
  const [empty, setEmpty] = useState(false)
  const tidy = name.trim()
  const sit = () => {
    setEmpty(!tidy)
    if (tidy) return onSitDown(tidy)
  }
  const wrong = empty ? words.typeAName : nameIsTaken ? words.nameIsTaken : ''
  return (
    <Form
      className="sit"
      onSubmit={e => {
        e.preventDefault()
        void sit()
      }}
    >
      <TextField
        className="field"
        value={name}
        onChange={setName}
        maxLength={NAME_LENGTH}
        autoComplete="off"
        isInvalid={!!wrong}
      >
        <Label>{words.yourName}</Label>
        <Input />
      </TextField>
      <div className="go">
        <Button look="goes on" onPress={sit}>
          {words.sitDown}
        </Button>
      </div>
      {wrong && (
        <p className="notice" role="alert">
          {wrong}
        </p>
      )}
    </Form>
  )
}

function IsThatYou({
  words,
  person,
  onThatsMe,
  onNo
}: DoorProps & { person: AtTheDoor; onNo: () => void }) {
  return (
    <section className="ask">
      <h2>{words.areYou(person.name)}</h2>
      <div className="ways two">
        <Way look="goes on" onPress={() => onThatsMe(person.id)}>
          {words.thatsMe}
        </Way>
        <Way look="dark" onPress={onNo}>
          {words.notMe}
        </Way>
      </div>
    </section>
  )
}
