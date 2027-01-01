import { useEffect, useState } from 'react'
import { savedPractice } from '../talk/practice-save.ts'
import { WordsContext, wordsIn } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import {
  keepLanguage,
  roomHistoryKey,
  yourLanguage,
  yourRooms
} from './remembered.ts'
import { Title } from './Title.tsx'
import { nameTab } from './tab.ts'
import {
  askAboutRooms,
  makeRoom,
  openRoom,
  playAlone,
  type Failure
} from './ways-on.ts'

/** The page at `/`, and the one you see when a link leads to no room any more. */
export function TitleScreen({ roomIsGone }: { roomIsGone?: boolean }) {
  const [language, setLanguage] = useState(yourLanguage)
  const [played, setPlayed] = useState(hasPlayed)
  const [rooms, setRooms] = useState(yourRooms)
  const [failure, setFailure] = useState<Failure | undefined>(
    roomIsGone ? 'roomIsGone' : undefined
  )
  const words = wordsIn(language)

  useEffect(() => {
    document.documentElement.lang = language
    nameTab(words.room.title)
  }, [language, words])

  useEffect(() => {
    async function look() {
      setPlayed(hasPlayed())
      setRooms(yourRooms())
      await askAboutRooms()
      setRooms(yourRooms())
    }
    const back = (e: PageTransitionEvent) => void (e.persisted && look())
    const changed = (e: StorageEvent) => {
      setPlayed(hasPlayed())
      if (e.key === null || e.key === roomHistoryKey()) setRooms(yourRooms())
    }
    addEventListener('pageshow', back)
    addEventListener('storage', changed)
    void look()
    return () => {
      removeEventListener('pageshow', back)
      removeEventListener('storage', changed)
    }
  }, [])

  async function go(way: () => Promise<Failure | undefined>) {
    setFailure(undefined)
    setFailure(await way())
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
        played={played}
        failure={failure}
        onOpen={key => go(() => openRoom(key))}
        onMake={() => go(makeRoom)}
        onSinglePlayer={() => go(playAlone)}
      />
    </WordsContext>
  )
}

const hasPlayed = () => !!savedPractice()?.table.hands
