import { useEffect, useState } from 'react'
import type { RoomNow } from '../../wire.ts'
import { enterRoom, type Room } from '../talk/room.ts'
import type { Screen } from '../layout/layout.ts'
import { PlayingTable } from '../table/PlayingTable.tsx'
import { useWords } from '../table/words.ts'
import { Door } from './Door.tsx'
import { Sealed } from './Sealed.tsx'
import { RoomControls } from './RoomControls.tsx'
import { TitleScreen, type LanguageChoice } from './TitleScreen.tsx'
import {
  browserToken,
  forgetRoom,
  go,
  rememberName,
  roomPath,
  savedName,
  titlePath
} from './navigation.ts'

export function RoomScreen({
  roomKey,
  screen,
  ...language
}: LanguageChoice & { roomKey: string; screen: Screen }) {
  const words = useWords().room
  const [entry, setEntry] = useState<{ room: Room; now: RoomNow } | null>(null)
  const [lost, setLost] = useState(false)
  const [closed, setClosed] = useState(false)
  const [taken, setTaken] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const room = enterRoom(
      { room: roomKey, me: browserToken() },
      {
        now: state => {
          setEntry({ room, now: state })
          if (state.is === 'door') forgetRoom(roomKey)
        },
        lost: setLost,
        closed: why => {
          if (why === 'gone') forgetRoom(roomKey)
          setClosed(true)
        }
      }
    )
    return () => room.leave()
  }, [roomKey])
  if (closed) return <TitleScreen {...language} roomIsGone />
  if (!entry)
    return (
      <main className="room">
        <p role="status">{lost ? words.connectionLost : words.opening}</p>
      </main>
    )
  const { now, room } = entry
  if (now.is === 'table')
    return (
      <PlayingTable join={room.table} screen={screen} lost={lost}>
        <RoomControls
          {...language}
          lost={lost}
          at={{ key: roomKey, room, now }}
        />
      </PlayingTable>
    )
  if (now.is === 'sealed') {
    const next = async () => {
      try {
        const key = await room.playAgain()
        if (!key) throw Error('lost')
        go(roomPath(key))
      } catch {
        setNotice(words.noConnection)
      }
    }
    return (
      <>
        <Sealed
          {...language}
          words={words}
          lines={now.lines}
          onPlayAgain={next}
          onLeave={() => go(titlePath)}
        />
        {notice && <p role="alert">{notice}</p>}
      </>
    )
  }
  const sitDown = async (name: string) => {
    setTaken(false)
    setNotice('')
    const refusal = await room.say({ t: 'sit', name })
    if (!refusal) rememberName(name)
    else if (refusal === 'taken') setTaken(true)
    else
      setNotice(refusal === 'full' ? words.allPlacesTaken : words.noConnection)
  }
  const claim = async (id: string) => {
    const refusal = await room.say({ t: 'claim', id })
    if (refusal) setNotice(words.noConnection)
  }
  return (
    <Door
      {...language}
      words={words}
      people={now.people}
      full={now.full}
      nameIsTaken={taken}
      initialName={savedName()}
      notice={lost ? words.connectionLost : notice}
      onSitDown={sitDown}
      onThatsMe={claim}
      onBack={() => go(titlePath)}
    />
  )
}
