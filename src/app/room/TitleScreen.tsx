import { useEffect, useState } from 'react'
import type { Language } from './Language.tsx'
import {
  go,
  makeRoom,
  refreshRooms,
  roomPath,
  singlePath,
  yourRooms
} from './navigation.ts'
import { Title } from './Title.tsx'
import { useWords } from '../table/words.ts'

export interface LanguageChoice {
  language: Language
  onLanguage: (language: Language) => void
}
export function TitleScreen(
  props: LanguageChoice & { roomIsGone?: boolean; roomIsBusy?: boolean }
) {
  const words = useWords().room
  const [rooms, setRooms] = useState(yourRooms)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    function fromStorage(event: StorageEvent) {
      if (event.key === 'rooms' || event.key === null) setRooms(yourRooms())
    }
    function returned(event: PageTransitionEvent) {
      if (!event.persisted) return
      setRooms(yourRooms())
      void refreshRooms().then(setRooms)
    }
    addEventListener('storage', fromStorage)
    addEventListener('pageshow', returned)
    void refreshRooms().then(setRooms)
    return () => {
      removeEventListener('storage', fromStorage)
      removeEventListener('pageshow', returned)
    }
  }, [])
  async function make() {
    setNotice('')
    try {
      go(roomPath(await makeRoom()))
    } catch (e) {
      const why = e instanceof Error ? e.message : ''
      setNotice(
        why === 'many'
          ? words.roomRateLimit
          : why === 'full'
            ? words.tooManyRooms
            : words.noConnection
      )
    }
  }
  return (
    <Title
      {...props}
      words={words}
      rooms={rooms}
      notice={notice}
      onOpen={key => go(roomPath(key))}
      onMake={make}
      onSinglePlayer={() => go(singlePath)}
    />
  )
}
