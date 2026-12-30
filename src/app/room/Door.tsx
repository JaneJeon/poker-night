import { useState } from 'react'
import { Form } from 'react-aria-components/Form'
import { Input, Label, TextField } from 'react-aria-components/TextField'
import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'
import { TextButton } from '../ui/TextButton.tsx'
import { Trouble, type TroubleProps } from './Trouble.tsx'
import './door.css'

/** As long as a name can be and still be shown whole wherever it stands. */
const NAME_LENGTH = 14

interface DoorProps extends TroubleProps {
  /** Who has a place in the room and isn't here. One of them may be standing at the door with another phone. */
  away: { id: string; name: string }[]
  isFull: boolean
  /** A previous player can still take back their chips when a new 300 won't fit. */
  newBuyIn?: boolean
  /** The name this device remembers. */
  rememberedName: string
  onSitDown: (name: string) => void | Promise<void>
  onThatsMe: (id: string) => void | Promise<void>
  onLeave: () => void | Promise<void>
}

/**
 * What you're asked at a room's door, on your own side of the table: your name, or which of the people who are away you are. Those
 * two ways in are kept apart, because one takes a free place and the other takes back your own.
 */
export function Door(props: DoorProps) {
  const { away, isFull, isLost } = props
  const words = useWords().room
  const [name, setName] = useState(props.rememberedName)
  const [last, setLast] = useState<'asked' | 'no name' | 'moved on'>('asked')
  const [isNewcomer, setNewcomer] = useState(false)
  const [namesakeId, setNamesakeId] = useState<string | null>(null)
  const namesake = away.find(person => person.id === namesakeId)
  const candidates = namesake ? [namesake] : away
  const refusal =
    last === 'asked' ? props.refusal : last === 'no name' ? 'name' : undefined
  const isAskedForName =
    !isFull && !namesake && (isNewcomer || away.length === 0)

  function typeName(typed: string) {
    setName(typed)
    setLast('moved on')
    setNewcomer(true) // so the field stays when somebody in the room goes away meanwhile
  }
  function sitDown() {
    const tidyName = name.replace(/\s+/g, ' ').trim()
    if (!tidyName) return setLast('no name')
    // Somebody with the name of a person who is away is most likely that person, on another phone or in another browser.
    const sameName = away.find(person => person.name === tidyName)
    setLast(sameName ? 'moved on' : 'asked')
    if (!sameName) return props.onSitDown(tidyName)
    setNamesakeId(sameName.id)
  }
  function comeBackAs(id: string) {
    setLast('asked')
    return props.onThatsMe(id)
  }
  function answerAs(who: 'newcomer' | 'somebody who was here') {
    setLast('moved on')
    setNamesakeId(null)
    setNewcomer(who === 'newcomer')
  }

  return (
    <div className="door-questions">
      <Trouble isLost={isLost} refusal={refusal} />
      {isFull && <p>{words.allPlacesTaken}</p>}
      {!isFull && props.newBuyIn === false && !refusal && !isLost && (
        <p>{words.noNewBuyIn}</p>
      )}
      {isAskedForName ? (
        <>
          <Form onSubmit={event => event.preventDefault()}>
            <TextField
              value={name}
              onChange={typeName}
              maxLength={NAME_LENGTH}
              autoComplete="off"
            >
              <Label>{words.yourName}</Label>
              <Input autoCapitalize="words" enterKeyHint="go" />
            </TextField>
            <Button
              look="goes on"
              isSubmit
              isDisabled={isLost}
              onPress={sitDown}
            >
              {words.sitDown}
            </Button>
          </Form>
          {away.length > 0 && (
            <TextButton onPress={() => answerAs('somebody who was here')}>
              {words.wasHereBefore}
            </TextButton>
          )}
        </>
      ) : candidates.length > 0 ? (
        <>
          <p>
            {candidates.length === 1
              ? words.areYou(candidates[0].name)
              : words.whoAreYou}
          </p>
          <div className="candidates">
            {candidates.map(person => (
              <Button
                key={person.id}
                look="goes on"
                isDisabled={isLost}
                onPress={() => comeBackAs(person.id)}
              >
                {candidates.length === 1 ? words.thatsMe : person.name}
              </Button>
            ))}
          </div>
          {!isFull && (
            <Button look="dark" onPress={() => answerAs('newcomer')}>
              {words.anotherName}
            </Button>
          )}
        </>
      ) : (
        <Button look="dark" onPress={props.onLeave}>
          {words.leave}
        </Button>
      )}
    </div>
  )
}
