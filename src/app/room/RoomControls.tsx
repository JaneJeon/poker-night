import { useEffect, useRef, useState } from 'react'
import type { TableButton } from '../signs/buttons.ts'
import { choices } from '../signs/choices.ts'
import { youChoose } from '../signs/lit.ts'
import type { TableState } from '../state/state.ts'
import { ButtonBar } from '../table/ButtonBar.tsx'
import { useLayout, useTable } from '../table/context.ts'
import { Label } from '../table/Label.tsx'
import { useWords } from '../table/words.ts'
import type { OpenNow } from '../talk/room.ts'
import { between, personOf, seatOf, type Said } from '../things/said.ts'
import { chipsIn } from '../things/thing.ts'
import { Button } from '../ui/Button.tsx'
import { TextButton } from '../ui/TextButton.tsx'
import type { Language } from '../words/words.ts'
import { RoomMenu } from './RoomMenu.tsx'
import { sendLink } from './send-link.ts'
import type { Visit } from './visit.ts'

interface RoomControlsProps {
  now: OpenNow
  visit: Visit
  isLost: boolean
  language: Language
  onLanguage: (language: Language) => void
}
/** What there is at a table because the others are people somewhere else: the link, the paper, and going on without somebody. */
export function RoomControls(props: RoomControlsProps) {
  const { now, visit, isLost, ...languages } = props
  const words = useWords().room
  const [isCopied, setCopied] = useBriefly(2400)
  async function onSendLink() {
    setCopied(await sendLink(visit.key, words.title))
  }
  const isAlone = now.players.length === 1
  const hasFreePlace = now.players.length < 4 && between(now)
  return (
    <>
      <RoomMenu
        now={now}
        visit={visit}
        onSendLink={onSendLink}
        isLinkCopied={isCopied}
        {...languages}
      >
        {!isLost && !isAlone && hasFreePlace && (
          <TextButton onPress={onSendLink}>
            {isCopied ? words.linkCopied : words.sendLink}
          </TextButton>
        )}
      </RoomMenu>
      {isLost ? (
        <Notice>{words.connectionLost}</Notice>
      ) : (
        <>
          {isAlone && (
            <ButtonBar
              isWaiting={false}
              buttons={[
                {
                  says: { is: isCopied ? 'link copied' : 'send the link' },
                  side: 'whole',
                  onPress: onSendLink
                }
              ]}
            />
          )}
          <GoOnWithout now={now} visit={visit} />
          {!now.late && <WentOnWithoutYou />}
          <PlacesToFree now={now} visit={visit} />
        </>
      )}
    </>
  )
}

/** What there is to know when there's nothing to press, in the place of the buttons. */
function Notice({ children }: { children: string }) {
  const { x, y, width, height } = useLayout().buttons
  const line = 26
  const box = { x, y: y + (height - line) / 2, width, height: line }
  return (
    <Label box={box} plain={children} align="center">
      <span role="status">{children}</span>
    </Label>
  )
}

/** The hand waited for you while you were gone. */
function WentOnWithoutYou() {
  const words = useWords().room
  const table = useTable(s => s.table)
  const isFree = useTable(isNothingToPress)
  const seat = table && seatOf(table, table.me)
  if (!seat?.gone || !isFree) return null
  return (
    <Notice>{seat.folded ? words.othersFolded : words.othersChecked}</Notice>
  )
}
const isNothingToPress = (s: TableState) =>
  !s.quiet && !s.trips.size && !s.hand && !choices(s).length

/** True for a moment, and then no longer. */
function useBriefly(ms: number) {
  const [is, setIs] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  function set(next: boolean) {
    clearTimeout(timer.current)
    setIs(next)
    if (next) timer.current = setTimeout(() => setIs(false), ms)
  }
  return [is, set] as const
}

type AtRoom = Pick<RoomControlsProps, 'now' | 'visit'>

/** The hand waits for somebody who isn't here. Two taps, because it says something for them. */
function GoOnWithout({ now, visit }: AtRoom) {
  const table = useTable(s => s.table)
  const isFree = useTable(isNothingToPress)
  const [isAsked, setAsked] = useBriefly(4000)
  const id = now.late
  const hand = table?.hand
  if (!id || !hand || !isFree || youChoose(table)) return null
  const isShown = hand.no === now.hand?.no && hand.n === now.hand.n
  const seat = seatOf(table, id)
  if (!isShown || !seat) return null
  const { name } = personOf(table, id)!
  const checks = hand.street > 0 && seat.bet === hand.high
  const ways: TableButton['says'] = !isAsked
    ? { is: 'go on without', name }
    : { is: checks ? 'check for' : 'fold for', name }
  function onPress() {
    if (!isAsked) return setAsked(true)
    setAsked(false)
    return visit.ask({ t: 'skip', id: id!, no: hand!.no, n: hand!.n })
  }
  return (
    <ButtonBar
      isWaiting={false}
      buttons={[{ says: ways, side: 'whole', onPress }]}
    />
  )
}

/** Somebody new needs a place when all are taken, and whoever isn't here and holds no cards can give theirs. */
function placesToFree(table: Said) {
  if (table.players.length < 4) return []
  return table.players.filter(
    p => !p.on && p.id !== table.me && (between(table) || !seatOf(table, p.id))
  )
}
function PlacesToFree({ now, visit }: AtRoom) {
  const words = useWords().room
  const { others } = useLayout()
  const table = useTable(s => s.table)
  const things = useTable(s => s.things)
  const isQuiet = useTable(s => s.quiet || !!s.trips.size)
  if (!table || isQuiet || table.players.length !== now.players.length)
    return null
  return placesToFree(table)
    .filter(p => !chipsIn(things, `won:${p.id}`).length)
    .map(({ id }) => {
      const { x, y, width, height } = others[id].action
      return (
        <div
          key={id}
          className="free-this-place"
          style={{ left: x, top: y, width, height }}
        >
          <Button look="light" onPress={() => visit.ask({ t: 'remove', id })}>
            {words.freeThisPlace}
          </Button>
        </div>
      )
    })
}
