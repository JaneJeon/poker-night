import type { CSSProperties } from 'react'
import { useWords } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { Case } from './Case.tsx'
import { LanguageSwitch } from './Language.tsx'
import type { Failure } from './ways-on.ts'
import { Ways, type WaysProps } from './Ways.tsx'
import './title.css'
import './trouble.css'

interface TitleProps extends WaysProps {
  language: Language
  onLanguage: (language: Language) => void
  failure?: Failure
}

/** The title: the family's own case, open, and the ways on from here. What you most likely want comes first. */
export function Title({
  language,
  onLanguage,
  failure,
  rooms,
  ...ways
}: TitleProps) {
  const words = useWords().room
  const open = rooms.filter(room => !room.over).length
  const lists = open > 1 || rooms.some(room => room.over)
  const high = 2 + (open ? 1.32 : 0) + (lists ? 1 : 0) + (failure ? 0.5 : 0)
  return (
    <main
      className="cloth door title"
      style={{ '--ways': high } as CSSProperties}
    >
      <section className="case">
        <h1>{words.title}</h1>
        <LanguageSwitch language={language} onLanguage={onLanguage} />
        <Case />
      </section>
      <section className="title-ways">
        {failure && (
          <p className="trouble" role="alert">
            {words[failure]}
          </p>
        )}
        <Ways {...ways} rooms={rooms} />
      </section>
    </main>
  )
}
