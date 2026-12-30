import { useLayout, useTable } from '../table/context.ts'
import { useWords } from '../table/words.ts'
import type { Say } from '../talk/talk.ts'
import { displayName, type Language } from '../words/words.ts'
import { Menu } from './Menu.tsx'
import type { PaperLine } from './Paper.tsx'
import './solo-menu.css'

interface SoloMenuProps {
  say: (say: Say) => Promise<void>
  language: Language
  onLanguage: (language: Language) => void
  onLeave: () => void
}
/** The menu at the end of the strip, with the single-player scores and no room link. */
export function SoloMenu({ say, ...menu }: SoloMenuProps) {
  const { strip } = useLayout()
  const words = useWords()
  const scores = useTable(s => s.table?.paper) ?? []
  const lines: PaperLine[] = scores.map(({ name, net, chips }) => ({
    name: displayName(words, name),
    net,
    chips,
    place: 'here',
    borrowed: []
  }))
  return (
    <div
      className="strip-end"
      style={{ left: strip.x, width: strip.width, height: strip.height }}
    >
      <Menu
        {...menu}
        lines={lines}
        onStartOver={() => say({ t: 'start over' })}
        linkCopied={false}
        holdsCards={false}
      />
    </div>
  )
}
