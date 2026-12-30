import { useSyncExternalStore, type CSSProperties } from 'react'
import { useWords } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import { Case } from './Case.tsx'
import { LanguageSwitch } from './Language.tsx'
import type { YourRoom } from './remembered.ts'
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
  const width = useWindow(() => innerWidth)
  const height = useWindow(() => innerHeight)
  const { open, over } = fitting(rooms, width, height, !!failure)
  // How many buttons high the ways are. The case takes what's left (title.css).
  const high = open.length + 2 + over.length * 0.8 + (failure ? 0.5 : 0)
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
        <Ways {...ways} rooms={[...open, ...over]} />
      </section>
    </main>
  )
}

const WAY = 62

/** As many of the rooms as there's room for, so that nothing lies below the edge. */
function fitting(
  rooms: YourRoom[],
  width: number,
  height: number,
  hasFailed: boolean
) {
  const besideTheCase = width >= 800 && width > height
  const above = besideTheCase ? 100 : 196 + width * 0.37
  const free = height - above - (hasFailed ? 34 : 0)
  const most = Math.max(1, Math.min(4, Math.floor(free / WAY) - 2))
  const open = rooms.filter(room => !room.over).slice(0, most)
  // One that's over isn't a place to go back to. You can still look at how it ended.
  const over = rooms
    .filter(room => room.over && room.who.length)
    .slice(0, Math.min(2, most - open.length))
  return { open, over }
}

const useWindow = (size: () => number) => useSyncExternalStore(onResize, size)
function onResize(changed: () => void) {
  addEventListener('resize', changed)
  return () => removeEventListener('resize', changed)
}
