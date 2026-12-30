import { useLayout } from '../table/context.ts'
import type { Say } from '../talk/talk.ts'
import type { Language } from '../words/words.ts'
import { Menu } from './Menu.tsx'
import './solo-menu.css'

interface SoloMenuProps {
  say: (say: Say) => Promise<void>
  language: Language
  onLanguage: (language: Language) => void
  onLeave: () => void
}
/** The menu at the end of the strip. Single player has no paper and no link. */
export function SoloMenu({ say, ...menu }: SoloMenuProps) {
  const { strip, mine } = useLayout()
  return (
    <div
      className="strip-end"
      style={{ left: strip.x, width: strip.width, height: strip.height }}
    >
      <Menu
        {...menu}
        maxHeight={mine.name.y - 8}
        onStartOver={() => say({ t: 'start over' })}
        linkCopied={false}
        holdsCards={false}
      />
    </div>
  )
}
