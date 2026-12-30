// The page of single player.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../fonts.css'
import './base.css'
import { Symbols } from './draw/Symbols.tsx'
import type { Language } from './room/Language.tsx'
import {
  currentLanguage,
  goToTitle,
  rememberLanguage,
  rememberTheWayHere
} from './room/browser.ts'
import { SoloMenu } from './room/SoloMenu.tsx'
import { PlayingTable } from './table/PlayingTable.tsx'
import { WordsContext } from './table/words.ts'
import { practice } from './talk/practice.ts'
import { en } from './words/en.ts'
import { ko } from './words/ko.ts'

function Solo() {
  const [language, setLanguage] = useState(currentLanguage)
  function choose(next: Language) {
    rememberLanguage(next)
    setLanguage(next)
  }
  return (
    <WordsContext value={language === 'ko' ? ko : en}>
      <Symbols />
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

rememberTheWayHere()
createRoot(document.getElementById('app')!).render(<Solo />)
