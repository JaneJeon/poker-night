import { useLayout, useTable } from '../table/context.ts'
import { useWords } from '../table/words.ts'
import type { Say } from '../talk/talk.ts'
import { displayName, type Language } from '../words/words.ts'
import { ControlledMenu } from './Menu.tsx'
import { useSoloCornerHistory } from './back.ts'
import type { PaperLine } from './Paper.tsx'
import './solo-menu.css'

interface SoloMenuProps {
  say: (say: Say) => Promise<void>
  language: Language
  onLanguage: (language: Language) => void
  onLeave: () => void
}
/** The menu at the end of the strip, with the practice scores and no room link. */
export function SoloMenu(props: SoloMenuProps) {
  const [isOpen, setOpen] = useSoloCornerHistory()
  return <ControlledSoloMenu {...props} isOpen={isOpen} setOpen={setOpen} />
}

interface ControlledSoloMenuProps extends SoloMenuProps {
  isOpen: boolean
  setOpen: (open: boolean) => void
}

/** The same corner when its enclosing screen owns whether it is open. */
export function ControlledSoloMenu({
  say,
  isOpen,
  setOpen,
  ...menu
}: ControlledSoloMenuProps) {
  const { strip, mine } = useLayout()
  const words = useWords()
  const scores = useTable(s => s.table?.paper) ?? []
  const loans = useTable(s => s.table?.loans) ?? []
  const lines: PaperLine[] = scores.map(({ name, net, chips }) => ({
    name: displayName(words, name),
    net,
    chips,
    place: 'here',
    borrowed: loans
      .filter(loan => loan.to === name)
      .map(({ from, n }) => ({ from: displayName(words, from), n })),
    lent: loans
      .filter(loan => loan.from === name)
      .map(({ to, n }) => ({ to: displayName(words, to), n }))
  }))
  return (
    <div
      className="strip-end"
      style={{ left: strip.x, width: strip.width, height: strip.height }}
    >
      <ControlledMenu
        {...menu}
        isOpen={isOpen}
        setOpen={setOpen}
        lines={lines}
        paperBottom={Math.min(mine.word.y, mine.hand.y, mine.name.y)}
        onStartOver={() => say({ t: 'start over' })}
        linkCopied={false}
        holdsCards={false}
      />
    </div>
  )
}
