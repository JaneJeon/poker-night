import { useState } from 'react'
import { Dialog } from 'react-aria-components/Dialog'
import { Modal, ModalOverlay } from 'react-aria-components/Modal'
import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'
import { IconButton } from '../ui/IconButton.tsx'
import { MenuRow } from '../ui/MenuRow.tsx'
import { afterCorner, useBackCloses } from './back.ts'
import type { YourRoom } from './remembered.ts'
import './ways.css'

export interface WaysProps {
  /** The newest first. */
  rooms: YourRoom[]
  played?: boolean
  onOpen: (key: string) => void | Promise<void>
  onMake: () => void | Promise<void>
  onSinglePlayer: () => void | Promise<void>
}

/** The last open room is one press away. Scores never take its place. */
export function Ways({
  rooms,
  played,
  onOpen,
  onMake,
  onSinglePlayer
}: WaysProps) {
  const words = useWords().room
  const [last, ...others] = rooms.filter(room => !room.over)
  const past = rooms.filter(room => room.over)
  return (
    <div className="ways">
      {last && (
        <Button key={last.key} look="goes on" onPress={() => onOpen(last.key)}>
          <span className="resume-room">
            {words.resumeRoom}
            {last.who.length > 0 && <small> {last.who.join(', ')}</small>}
          </span>
        </Button>
      )}
      <Button look={last ? 'dark' : 'goes on'} onPress={onMake}>
        {words.makeRoom}
      </Button>
      <Button look="dark" onPress={onSinglePlayer}>
        {played ? words.resumePractice : words.singlePlayer}
      </Button>
      {(others.length > 0 || past.length > 0) && (
        <div className="room-lists">
          {others.length > 0 && (
            <RoomList title={words.otherRooms} rooms={others} onOpen={onOpen} />
          )}
          {past.length > 0 && (
            <RoomList title={words.pastResults} rooms={past} onOpen={onOpen} />
          )}
        </div>
      )}
    </div>
  )
}

function RoomList({
  title,
  rooms,
  onOpen
}: Pick<WaysProps, 'rooms' | 'onOpen'> & { title: string }) {
  const { language, room: words } = useWords()
  const [open, setOpen] = useState(false)
  useBackCloses(open, () => setOpen(false))
  const visit = new Intl.DateTimeFormat(language, {
    dateStyle: 'medium',
    timeStyle: 'short'
  })
  return (
    <>
      <MenuRow opensPage onPress={() => setOpen(true)}>
        {title}
      </MenuRow>
      <ModalOverlay
        className="room-shade"
        isDismissable
        isOpen={open}
        onOpenChange={setOpen}
      >
        <Modal className="room-list">
          <Dialog aria-label={title}>
            <header>
              <h2>{title}</h2>
              <IconButton icon="close" name={words.close} slot="close" />
            </header>
            <div className="visits">
              {rooms.map(room => (
                <MenuRow
                  key={room.key}
                  onPress={() => afterCorner(() => void onOpen(room.key))}
                  opensPage
                >
                  <span>
                    {room.who.join(', ') || words.yourRoom}
                    <small>
                      {words.lastVisit} · {visit.format(room.at)}
                    </small>
                  </span>
                </MenuRow>
              ))}
            </div>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  )
}
