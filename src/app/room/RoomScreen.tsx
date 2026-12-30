import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { OpenNow } from '../talk/room.ts'
import { PlayingTable } from '../table/PlayingTable.tsx'
import { useWords, WordsContext, wordsIn } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { AtTheDoor } from './AtTheDoor.tsx'
import { keepLanguage, yourLanguage } from './remembered.ts'
import { RoomControls } from './RoomControls.tsx'
import { Sealed } from './Sealed.tsx'
import { nameTab } from './tab.ts'
import { TitleScreen } from './TitleScreen.tsx'
import type { TroubleProps } from './Trouble.tsx'
import type { Visit } from './visit.ts'
import './room.css'

/** A room, whatever has become of it: its door, its table, or how it ended. */
export function RoomScreen({ visit }: { visit: Visit }) {
  const [language, setLanguage] = useState(yourLanguage)
  const words = wordsIn(language)
  const isNowhere = useStore(visit.store, s => s.isNowhere)
  useEffect(() => {
    document.documentElement.lang = language
    nameTab(words.room.title)
  }, [language, words])
  function onLanguage(next: Language) {
    keepLanguage(next)
    setLanguage(next)
  }
  if (isNowhere) return <TitleScreen roomIsGone />
  return (
    <WordsContext value={words}>
      <Room visit={visit} language={language} onLanguage={onLanguage} />
    </WordsContext>
  )
}

interface RoomProps {
  visit: Visit
  language: Language
  onLanguage: (language: Language) => void
}
function Room({ visit, ...languages }: RoomProps) {
  const { now, isLost, refusal } = useStore(visit.store)
  const trouble = { isLost, refusal: known(refusal) }
  if (!now) return <Opening isLost={isLost} />
  if (now.is === 'sealed')
    return (
      <main className="cloth whole-page sealed">
        <Sealed
          {...languages}
          {...trouble}
          lines={now.sealed}
          onPlayAgain={() => visit.ask({ t: 'again' })}
          onLeave={() => visit.leave()}
        />
      </main>
    )
  if (!now.me)
    return (
      <AtTheDoor now={now} visit={visit} {...languages} trouble={trouble} />
    )
  return <AtTheTable now={now} visit={visit} isLost={isLost} {...languages} />
}

function AtTheTable({
  now,
  visit,
  isLost,
  ...languages
}: RoomProps & { now: OpenNow; isLost: boolean }) {
  return (
    <PlayingTable key={now.me} join={visit.join} isLost={isLost}>
      {() => (
        <RoomControls now={now} visit={visit} isLost={isLost} {...languages} />
      )}
    </PlayingTable>
  )
}

const REFUSALS = ['name', 'taken', 'net'] as const
const known = (refusal?: string): TroubleProps['refusal'] =>
  REFUSALS.find(one => one === refusal)

/** Said only when it takes a while (room.css). */
function Opening({ isLost }: { isLost: boolean }) {
  const words = useWords().room
  return (
    <main className="cloth whole-page">
      <p className="opening" role="status">
        {isLost ? words.connectionLost : words.opening}
      </p>
    </main>
  )
}
