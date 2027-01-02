import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { TableModal, ConfirmAction } from '../ui/TableModal.tsx'
import { STACK } from '../../engine.ts'
import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider'
import { useInteractOutside } from 'react-aria/useInteractOutside'
import { Dialog, DialogTrigger } from 'react-aria-components/Dialog'
import { Popover } from 'react-aria-components/Popover'
import { useWords } from '../table/words.ts'
import type { Language } from '../words/words.ts'
import type { Act } from '../ui/act.ts'
import { IconButton } from '../ui/IconButton.tsx'
import { MenuRow } from '../ui/MenuRow.tsx'
import { useMenuHistory } from './back.ts'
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

/** The cross replaces the three lines, even when a finger presses the edge. */
const HEADER_INSET = 4
const EDGE = 2
const corner = (lines: Element) => {
  const { right, top } = lines.getBoundingClientRect()
  return new DOMRect(right + HEADER_INSET, top - HEADER_INSET, 0, 0)
}

/** Three lines, and the sheet of paper they open. A press beside the sheet puts it away and does what it does. */
export function Menu(contents: MenuProps) {
  const [isOpen, setOpen] = useMenuHistory()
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
  // Allow four ordinary score rows before resorting to compact spacing.
  // The invitation takes one extra row in a room.
  const fullSheet = contents.onSendLink ? 416 : 368
  const compact = (contents.paperBottom ?? Infinity) < fullSheet
  useInteractOutside({
    ref: sheet,
    isDisabled: !isOpen,
    onInteractOutside: e => {
      if ((e.target as Element)?.closest?.('.table-shade')) return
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
          data-compact={compact || undefined}
          data-practice={!!contents.onStartOver || undefined}
          style={
            {
              zIndex: 'var(--layer-sheet)',
              '--header-inset': `${HEADER_INSET}px`,
              '--place-top':
                contents.paperBottom === undefined
                  ? undefined
                  : `${Math.max(0, Math.floor(contents.paperBottom))}px`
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

function currentModal(canRestart: boolean): 'scores' | 'hands' | 'restart' {
  const modal = (history.state as { tableModal?: unknown } | null)?.tableModal
  return modal === 'hands' || (modal === 'restart' && canRestart)
    ? modal
    : 'scores'
}

/** What everybody here shares, what is only yours, and the way out, with a line between them. The order of hands opens over the paper. */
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
  const [page, show] = useState<'scores' | 'hands' | 'restart'>(() =>
    currentModal(!!onStartOver)
  )
  const rankings = useRef<HTMLButtonElement>(null)
  const restart = useRef<HTMLButtonElement>(null)
  const closing = useRef(false)
  useEffect(() => {
    const sync = () => {
      const state = history.state as {
        covered?: boolean
        tableModal?: unknown
      } | null
      // Older builds wrote a random marker without saying which modal it was.
      // That marker was pushed over the scores, so pass it without opening a guess.
      if (
        state?.covered &&
        typeof state.tableModal === 'string' &&
        /^0\.[a-z0-9]+$/.test(state.tableModal)
      ) {
        if (!closing.current) {
          closing.current = true
          history.back()
        }
        return
      }
      closing.current = false
      show(currentModal(!!onStartOver))
    }
    addEventListener('popstate', sync)
    addEventListener('pageshow', sync)
    sync()
    return () => {
      removeEventListener('popstate', sync)
      removeEventListener('pageshow', sync)
    }
  }, [onStartOver])
  const open = (modal: 'hands' | 'restart') => {
    history.pushState({ ...history.state, tableModal: modal }, '')
    show(modal)
  }
  const thenClose = (act: Act) => () => {
    close()
    return act()
  }
  const cross = (
    <IconButton key="close" icon="close" name={words.close} slot="close" />
  )
  const back = () => {
    if (closing.current) return
    closing.current = true
    history.back()
  }
  return (
    <>
      <header>
        {!!lines?.length && <h2>{words.scores}</h2>}
        {cross}
      </header>
      {page === 'restart' && onStartOver && (
        <ConfirmAction
          title={words.restart(STACK)}
          returnTo={restart}
          dismiss={back}
          cancel={words.cancel}
          confirm={words.startOver}
          accept={thenClose(onStartOver)}
        />
      )}
      {page === 'hands' && (
        <TableModal
          title={words.orderOfHands}
          returnTo={rankings}
          closeLabel={words.close}
          dismiss={back}
        >
          <OrderOfHands />
        </TableModal>
      )}
      <div className="menu-body">
        {!!lines?.length && (
          <div className="scrolls">
            <Paper lines={lines} />
          </div>
        )}
        <div className="menu-options">
          {onSendLink && (
            <MenuRow onPress={onSendLink}>
              {linkCopied ? words.linkCopied : words.sendLink}
            </MenuRow>
          )}
          <MenuRow ref={rankings} opensPage onPress={() => open('hands')}>
            {words.orderOfHands}
          </MenuRow>
          {onLanguage && (
            <div className="menu-language">
              {words.myLanguage}
              <LanguageSwitch language={language} onLanguage={onLanguage} />
            </div>
          )}
        </div>
        <footer>
          {onStartOver && (
            <MenuRow ref={restart} costs onPress={() => open('restart')}>
              {words.startOver}
            </MenuRow>
          )}
          {yourName && onNotMe && (
            <MenuRow
              key={notMeVersion}
              about={yourName}
              onPress={thenClose(onNotMe)}
            >
              {words.notMe}
            </MenuRow>
          )}
          <MenuRow costs={holdsCards} onPress={onLeave}>
            {holdsCards ? words.foldAndLeave : words.leave}
          </MenuRow>
        </footer>
      </div>
    </>
  )
}
