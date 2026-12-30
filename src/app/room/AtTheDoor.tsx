import { useEffect, useState } from 'react'
import type { Layout, Screen } from '../layout/layout.ts'
import { createTable } from '../state/play.ts'
import { useLayout } from '../table/context.ts'
import { useScreen } from '../table/screen.ts'
import { Table } from '../table/Table.tsx'
import type { OpenNow } from '../talk/room.ts'
import type { Said } from '../things/said.ts'
import type { Language } from '../words/words.ts'
import { Door } from './Door.tsx'
import { LanguageSwitch } from './Language.tsx'
import { yourName } from './remembered.ts'
import { RoomMenu } from './RoomMenu.tsx'
import type { TroubleProps } from './Trouble.tsx'
import type { Visit } from './visit.ts'

interface AtTheDoorProps {
  now: OpenNow
  visit: Visit
  trouble: TroubleProps
  language: Language
  onLanguage: (language: Language) => void
}
/** The room before you have a place in it: who's there and what's free, and your own side with the questions. */
export function AtTheDoor(props: AtTheDoorProps) {
  const { now } = props
  const screen = useScreen()
  const [table] = useState(createTable)
  useEffect(() => {
    table.hear(withoutTheGame(now), false)
    table.store.setState({ quiet: true })
  }, [table, now])
  return (
    <Table table={table} screen={screen} data-is-short={isShort(screen)}>
      <Questions {...props} isShort={isShort(screen)} />
    </Table>
  )
}

/** On some phones the keyboard takes its room from the page. Then only the questions are left of it (room.css). */
const isShort = ({ height }: Screen) => height < 480

/** The cards and chips of a hand that's going on aren't for you yet. */
const withoutTheGame = (now: OpenNow): Said => ({ ...now, hand: null })

function Questions({
  now,
  visit,
  trouble,
  language,
  onLanguage,
  isShort
}: AtTheDoorProps & { isShort: boolean }) {
  const layout = useLayout()
  // Whoever lost a place to another browser can take it back, also while that one is there.
  const away = now.players.filter(p => !p.on || p.id === now.was)
  return (
    <>
      <RoomMenu now={now} visit={visit} language={language} />
      <div className="your-side" style={yourSide(layout, isShort)}>
        <Door
          {...trouble}
          away={away}
          isFull={now.players.length > 3}
          rememberedName={yourName()}
          onSitDown={name => visit.ask({ t: 'sit', name })}
          onThatsMe={id => visit.ask({ t: 'claim', id })}
          onLeave={() => visit.leave()}
        />
        <LanguageSwitch language={language} onLanguage={onLanguage} />
      </div>
    </>
  )
}

/** From the lower edge of the others to yours. */
function yourSide({ bigLetters, mine, buttons }: Layout, isShort: boolean) {
  const { x, width, y, height } = buttons
  if (isShort) return { left: x, width, top: 12 }
  const top = bigLetters ? mine.word.y + 12 : mine.open.y - 30
  return { left: x, width, top, height: y + height - top }
}
