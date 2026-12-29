import { useEffect, useState } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import type { AtTheTable } from '../../wire.ts'
import type { Room } from '../talk/room.ts'
import { leavePractice, resetPractice } from '../talk/practice.ts'
import { useTable } from '../table/context.ts'
import { useWords } from '../table/words.ts'
import { PlaceActions } from './PlaceActions.tsx'
import { Corner, CornerSign } from './Corner.tsx'
import {
  go,
  rememberRoom,
  roomPath,
  singlePath,
  titlePath
} from './navigation.ts'
import type { LanguageChoice } from './TitleScreen.tsx'
import './room-controls.css'

interface Props extends LanguageChoice {
  at?: { key: string; room: Room; now: AtTheTable }
  lost?: boolean
}
export function RoomControls({ at, lost, ...language }: Props) {
  const words = useWords().room
  const table = useTable(s => s.table)
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [notice, setNotice] = useState('')
  const [waitingHand, setWaitingHand] = useState<number | null>(null)
  const returnWait =
    waitingHand !== null && table?.hand?.no === waitingHand && !table.hand.over
  const me = table?.me ?? null
  const seat = table?.hand?.seats.find(s => s.id === me)
  const mine = table?.players.find(p => p.id === me)
  const needed =
    !!seat &&
    !seat.folded &&
    !table?.hand?.over &&
    !table?.hand?.faceUp &&
    (!!mine?.chips || (table?.hand?.street === 0 && !seat.ready))
  const key = at?.key
  const names =
    table?.players
      .filter(p => p.id !== me)
      .map(p => p.name)
      .join('\n') ?? ''
  useEffect(() => {
    if (key && me) rememberRoom(key, names ? names.split('\n') : [])
  }, [key, me, names])
  async function sendLink() {
    if (!key) return
    const url = new URL(roomPath(key), location.origin).href
    if (navigator.share) {
      try {
        await navigator.share({ title: words.title, url })
        return
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setNotice(url)
    }
  }
  async function leave() {
    if (!at) {
      leavePractice()
      return go(titlePath)
    }
    if (lost) return go(titlePath)
    const result = await at.room.say({ t: 'leave' })
    if (result) setNotice(words.noConnection)
    else go(titlePath)
  }
  return (
    <>
      {at && !lost && (
        <PlaceActions
          room={at.room}
          onLost={() => setNotice(words.noConnection)}
          onReturnWait={setWaitingHand}
          onReturnNotice={setNotice}
        />
      )}
      <div className="table-controls">
        {at && table && table.players.length < 4 && (
          <AriaButton className="link-action" onPress={() => void sendLink()}>
            {copied ? words.linkCopied : words.sendLink}
          </AriaButton>
        )}
        <CornerSign words={words} onPress={() => setOpen(true)} />
      </div>
      {(lost || notice || returnWait) && (
        <div className="table-notice" role="status">
          {lost ? words.connectionLost : returnWait ? words.returnWait : notice}
        </div>
      )}
      <Corner
        words={words}
        {...language}
        isOpen={open}
        onOpenChange={setOpen}
        lines={at?.now.lines ?? []}
        loans={at?.now.loans}
        me={me}
        singlePlayer={!at}
        holdsCards={!lost && (at?.now.holdsCards ?? needed)}
        linkCopied={copied}
        onSendLink={sendLink}
        onStartAfresh={() => {
          resetPractice()
          go(singlePath)
        }}
        onLeave={leave}
      />
    </>
  )
}
