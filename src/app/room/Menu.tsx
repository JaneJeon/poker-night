import { useRef, useState, type CSSProperties } from 'react'
import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider'
import { useInteractOutside } from 'react-aria/useInteractOutside'
import { Dialog, DialogTrigger } from 'react-aria-components/Dialog'
import { Popover } from 'react-aria-components/Popover'
import { useWords } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import type { Act } from '../ui/act.ts'
import { IconButton } from '../ui/IconButton.tsx'
import { MenuRow } from '../ui/MenuRow.tsx'
import { useBackCloses } from './back.ts'
import { LanguageSwitch } from './Language.tsx'
import { OrderOfHands } from './OrderOfHands.tsx'
import { Paper, type PaperLine } from './Paper.tsx'
import './menu.css'

/** What isn't there to do has no act, and isn't in the menu. */
export interface MenuProps {
  /** The room's paper, or the scores in single player. */
  lines?: PaperLine[]
  /** Where the player's own place begins, measured from the top of the screen. */
  paperBottom?: number
  onSendLink?: Act
  linkCopied: boolean
  onStartOver?: Act
  language: Language
  /** Before you sit down the languages stand beside your name. */
  onLanguage?: (language: Language) => void
  /** The name at your place, for whoever finds that it's not theirs. */
  yourName?: string
  onNotMe?: Act
  notMeVersion?: string
  /** You hold cards that are still in play, so leaving folds them. */
  holdsCards: boolean
  onLeave: Act
}

/** The sheet lies over the lines that open it: the cross is where they were, and what's on it ends where they do. On a phone the lines are
 * so near the edge that the cross is a little lower, still under the finger. */
const PADDING = 10
const EDGE = 4
const corner = (lines: Element) => {
  const { right, top } = lines.getBoundingClientRect()
  return new DOMRect(right + PADDING, Math.max(EDGE, top - PADDING), 0, 0)
}

/** Three lines, and the sheet of paper they open. A press beside the sheet puts it away and does what it does. */
export function Menu(contents: MenuProps) {
  const [isOpen, setOpen] = useState(false)
  useBackCloses(isOpen, () => setOpen(false))
  return <ControlledMenu {...contents} isOpen={isOpen} setOpen={setOpen} />
}

interface ControlledMenuProps extends MenuProps {
  isOpen: boolean
  setOpen: (open: boolean) => void
}

/** The same corner in either kind of table. The route owns whether it is open. */
export function ControlledMenu({
  isOpen,
  setOpen,
  ...contents
}: ControlledMenuProps) {
  const words = useWords().room
  const lines = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const close = () => setOpen(false)
  useInteractOutside({
    ref: sheet,
    isDisabled: !isOpen,
    onInteractOutside: e => {
      if (!lines.current?.contains(e.target as Element)) close()
    }
  })
  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
      <IconButton ref={lines} icon="menu" name={words.menu} />
      <UNSAFE_PortalProvider
        getContainer={() => document.getElementById('over')}
      >
        <Popover
          ref={sheet}
          className="menu-sheet"
          style={
            {
              '--sheet-padding': `${PADDING}px`,
              '--paper-height':
                contents.paperBottom === undefined
                  ? undefined
                  : `${Math.max(0, Math.ceil(contents.paperBottom) - EDGE)}px`
            } as CSSProperties
          }
          isNonModal
          placement="bottom end"
          getTargetRect={corner}
          offset={0}
          containerPadding={EDGE}
          restoreFocus={({ modality, defaultTarget }) =>
            // After a finger or a mouse the space bar is for the table again, not for the lines.
            modality === 'pointer' ? document.body : defaultTarget
          }
        >
          <Dialog aria-label={words.menu}>
            <Contents {...contents} close={close} />
          </Dialog>
        </Popover>
      </UNSAFE_PortalProvider>
    </DialogTrigger>
  )
}

/** What everybody here shares, what is only yours, and the way out, with a line between them. The order of hands is a page of its own. */
function Contents({
  close,
  lines,
  onSendLink,
  linkCopied,
  onStartOver,
  language,
  onLanguage,
  yourName,
  onNotMe,
  notMeVersion,
  holdsCards,
  onLeave
}: MenuProps & { close: () => void }) {
  const words = useWords().room
  const [showsHands, setShowsHands] = useState(false)
  const thenClose = (act: Act) => () => {
    close()
    return act()
  }
  const cross = (
    <IconButton key="close" icon="close" name={words.close} slot="close" />
  )
  if (showsHands)
    return (
      <>
        <header>
          <IconButton
            key="back"
            icon="back"
            name={words.back}
            autoFocus
            onPress={() => setShowsHands(false)}
          />
          {cross}
        </header>
        <div className="scrolls">
          <OrderOfHands />
        </div>
      </>
    )
  return (
    <>
      <header>{cross}</header>
      {!!lines?.length && (
        <div className="scrolls">
          <Paper lines={lines} />
        </div>
      )}
      {(onSendLink || onStartOver) && (
        <div className="group">
          {onSendLink && (
            <MenuRow onPress={onSendLink}>
              {linkCopied ? words.linkCopied : words.sendLink}
            </MenuRow>
          )}
          {onStartOver && (
            <MenuRow onPress={thenClose(onStartOver)}>
              {words.startOver}
            </MenuRow>
          )}
        </div>
      )}
      <div className="group">
        <div className="with-language">
          <MenuRow onPress={() => setShowsHands(true)}>
            {words.orderOfHands}
          </MenuRow>
          {onLanguage && (
            <LanguageSwitch language={language} onLanguage={onLanguage} />
          )}
        </div>
        {yourName && onNotMe && (
          <MenuRow
            key={notMeVersion}
            about={yourName}
            onPress={thenClose(onNotMe)}
          >
            {words.notMe}
          </MenuRow>
        )}
      </div>
      <div className="group">
        <MenuRow costs={holdsCards} onPress={onLeave}>
          {holdsCards ? words.foldAndLeave : words.leave}
        </MenuRow>
      </div>
    </>
  )
}
