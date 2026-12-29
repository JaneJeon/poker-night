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
  /** The place this browser held until another took it. */
  was?: string | null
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
  const [askedId, setAsked] = useState<string | null>(null)
  const reclaimable = people.filter(p => !p.here || p.id === props.was)
  const asked = reclaimable.find(p => p.id === askedId)
  return (
    <main className="entry-cloth door-screen">
      <div className="room door">
        <h1>{words.title}</h1>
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
              <span className="presence">
                {p.here ? words.here : words.away}
              </span>
            </li>
          ))}
          {Array.from({ length: Math.max(0, 4 - people.length) }, (_, i) => (
            <li className="free-place" key={i}>
              {words.freePlace}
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
            {reclaimable.length > 0 && (
              <section className="before">
                <h2>{words.wasHereBefore}</h2>
                <div className="ways">
                  {reclaimable.map(p => (
                    <Way key={p.id} look="dark" onPress={() => setAsked(p.id)}>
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
      </div>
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
