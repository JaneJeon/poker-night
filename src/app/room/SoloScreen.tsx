import { useState } from 'react'
import { PlayingTable } from '../table/PlayingTable.tsx'
import { WordsContext, wordsIn } from '../table/words.ts'
import { practice } from '../talk/practice.ts'
import type { Language } from '../words/words.ts'
import { keepLanguage, yourLanguage } from './remembered.ts'
import { SoloMenu } from './SoloMenu.tsx'
import { goToTitle } from './ways-back.ts'

/** Single player. */
export function SoloScreen() {
  const [language, setLanguage] = useState(yourLanguage)
  function choose(next: Language) {
    keepLanguage(next)
    setLanguage(next)
  }
  return (
    <WordsContext value={wordsIn(language)}>
      <PlayingTable join={practice}>
        {say => (
          <SoloMenu
            say={say}
            language={language}
            onLanguage={choose}
            onLeave={goToTitle}
          />
        )}
      </PlayingTable>
    </WordsContext>
  )
}
