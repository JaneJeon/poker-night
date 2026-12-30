import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'
import { TextButton } from '../ui/TextButton.tsx'
import './ways.css'

/** A room this device has a place in. */
export interface YourRoom {
  key: string
  /** Who else sits there. */
  who: string[]
  /** The room has ended, and how it ended can still be read. */
  over?: boolean
}

interface WaysProps {
  /** The newest first. */
  rooms: YourRoom[]
  onOpen: (key: string) => void | Promise<void>
  onMake: () => void | Promise<void>
  onSinglePlayer: () => void | Promise<void>
}

/** The ways on from the title: back to a room you have a place in, a new room, or single player. */
export function Ways({ rooms, onOpen, onMake, onSinglePlayer }: WaysProps) {
  const words = useWords().room
  const open = rooms.filter(room => !room.over)
  const past = rooms.filter(room => room.over)
  return (
    <div className="ways">
      {open.map((room, i) => (
        <Button
          key={room.key}
          look={i ? 'dark' : 'goes on'}
          onPress={() => onOpen(room.key)}
        >
          {room.who.length ? words.backTo(room.who) : words.backToYourRoom}
        </Button>
      ))}
      <Button look={open.length ? 'dark' : 'goes on'} onPress={onMake}>
        {words.makeRoom}
      </Button>
      <Button look="dark" onPress={onSinglePlayer}>
        {words.singlePlayer}
      </Button>
      {past.map(room => (
        <TextButton key={room.key} onPress={() => onOpen(room.key)}>
          {`${room.who.join(', ')} · ${words.itsOver}`}
        </TextButton>
      ))}
    </div>
  )
}
