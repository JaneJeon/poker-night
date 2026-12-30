import { useEffect, useState } from 'react'
import { WordsContext, wordsIn } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { keepLanguage, yourLanguage, yourRooms } from './remembered.ts'
import { Title } from './Title.tsx'
import {
  askAboutRooms,
  makeRoom,
  openRoom,
  playAlone,
  type Trouble
} from './ways-on.ts'

/** The page at `/`, and the one you see when a link leads to no room any more. */
export function TitleScreen({ roomIsGone }: { roomIsGone?: boolean }) {
  const [language, setLanguage] = useState(yourLanguage)
  const [rooms, setRooms] = useState(yourRooms)
  const [trouble, setTrouble] = useState<Trouble | undefined>(
    roomIsGone ? 'roomIsGone' : undefined
  )
  const words = wordsIn(language)

  useEffect(() => {
    document.documentElement.lang = language
    document.title = words.room.title
  }, [language, words])

  useEffect(() => {
    async function look() {
      setRooms(yourRooms())
      await askAboutRooms()
      setRooms(yourRooms())
    }
    const back = (e: PageTransitionEvent) => void (e.persisted && look())
    addEventListener('pageshow', back)
    void look()
    return () => removeEventListener('pageshow', back)
  }, [])

  async function go(way: () => Promise<Trouble | undefined>) {
    setTrouble(undefined)
    setTrouble(await way())
  }
  function onLanguage(next: Language) {
    keepLanguage(next)
    setLanguage(next)
  }

  return (
    <WordsContext value={words}>
      <Title
        language={language}
        onLanguage={onLanguage}
        rooms={rooms}
        trouble={trouble}
        onOpen={key => go(() => openRoom(key))}
        onMake={() => go(makeRoom)}
        onSinglePlayer={() => go(playAlone)}
      />
    </WordsContext>
  )
}
