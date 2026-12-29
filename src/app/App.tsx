import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Symbols } from './draw/Symbols.tsx'
import { PlayingTable } from './table/PlayingTable.tsx'
import { practice } from './talk/practice.ts'
import { TitleScreen } from './room/TitleScreen.tsx'
import { RoomScreen } from './room/RoomScreen.tsx'
import { RoomControls } from './room/RoomControls.tsx'
import { currentLanguage, rememberLanguage } from './room/navigation.ts'
import type { Language } from './room/Language.tsx'
import { WordsContext } from './table/words.ts'
import { en } from './words/en.ts'
import { ko } from './words/ko.ts'

export function App() {
  const width = useWindow(() => innerWidth)
  const height = useWindow(() => innerHeight)
  const screen = useMemo(() => ({ width, height }), [width, height])
  const [language, setLanguage] = useState(currentLanguage)
  function onLanguage(next: Language) {
    rememberLanguage(next)
    setLanguage(next)
  }
  const choice = { language, onLanguage }
  const path = location.pathname.split('/').filter(Boolean)
  const key = path[0] === 'new' && path[1] === 't' ? path[2] : null
  const single = path[0] === 'table.html' || path[1] === 'solo'
  const words = language === 'ko' ? ko : en
  useEffect(() => {
    document.documentElement.lang = language
    document.title = words.room.title
  }, [language, words])
  return (
    <WordsContext value={words}>
      <Symbols />
      {key ? (
        <RoomScreen roomKey={key} screen={screen} {...choice} />
      ) : single ? (
        <PlayingTable join={practice} screen={screen}>
          <RoomControls {...choice} />
        </PlayingTable>
      ) : (
        <TitleScreen {...choice} />
      )}
    </WordsContext>
  )
}
const useWindow = (read: () => number) => useSyncExternalStore(onResize, read)
function onResize(changed: () => void) {
  addEventListener('resize', changed)
  return () => removeEventListener('resize', changed)
}
