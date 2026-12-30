import { useRef, useState } from 'react'
import { useInteractOutside } from 'react-aria/useInteractOutside'
import { UNSAFE_PortalProvider } from 'react-aria/PortalProvider'
import { Button as AriaButton } from 'react-aria-components/Button'
import { Dialog, DialogTrigger } from 'react-aria-components/Dialog'
import { Popover } from 'react-aria-components/Popover'
import { useWords } from '../table/words.ts'
import { Button } from '../ui/Button.tsx'
import { useBackCloses } from './back.ts'
import { LanguageSwitch, type Language } from './Language.tsx'
import { OrderOfHands } from './OrderOfHands.tsx'
import { Paper, type PaperLine } from './Paper.tsx'
import './menu.css'

type Act = () => void | Promise<void>

/** What isn't there to do has no act, and isn't in the menu. */
interface MenuProps {
  /** How far down the page it may reach: your own place stays in view, because your turn can come while it's open. */
  maxHeight: number
  /** The room's paper. Single player has none. */
  lines?: PaperLine[]
  onNotMe?: Act
  onSendLink?: Act
  linkCopied: boolean
  onStartOver?: Act
  language: Language
  /** Before you sit down the languages stand beside your name. */
  onLanguage?: (language: Language) => void
  /** You hold cards that are still in play, so leaving folds them. */
  holdsCards: boolean
  onLeave: Act
}

/** The sheet lies over the lines that open it, so that "Close" is where they were and what's on it ends where they do. */
const EDGE = 4
const PADDING = 10
const corner = (lines: Element) =>
  new DOMRect(lines.getBoundingClientRect().right + PADDING, EDGE, 0, 0)

/** Three lines, and the sheet of paper they open. A press beside the sheet puts it away and does what it does. */
export function Menu({ maxHeight, ...contents }: MenuProps) {
  const words = useWords().room
  const [isOpen, setOpen] = useState(false)
  const lines = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const close = () => setOpen(false)
  useBackCloses(isOpen, close)
  useInteractOutside({
    ref: sheet,
    isDisabled: !isOpen,
    onInteractOutside: e => {
      if (!lines.current?.contains(e.target as Element)) close()
    }
  })
  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setOpen}>
      <AriaButton ref={lines} className="menu" aria-label={words.menu}>
        <svg viewBox="3 3 18 18" aria-hidden="true">
          <path d="M4 6.5h16M4 12h16M4 17.5h16" />
        </svg>
      </AriaButton>
      <UNSAFE_PortalProvider
        getContainer={() => document.getElementById('over')}
      >
        <Popover
          ref={sheet}
          className="menu-sheet"
          style={{ paddingInline: PADDING }}
          isNonModal
          placement="bottom end"
          getTargetRect={corner}
          offset={0}
          containerPadding={EDGE}
          maxHeight={maxHeight}
          restoreFocus={({ modality, defaultTarget }) =>
            // After a finger or a mouse the space bar is for the table again, not for the lines.
            modality === 'pointer' ? document.body : defaultTarget
          }
        >
          <Dialog className="menu-contents" aria-label={words.menu}>
            <Contents {...contents} close={close} />
          </Dialog>
        </Popover>
      </UNSAFE_PortalProvider>
    </DialogTrigger>
  )
}

/** What everybody here shares, what is only on your own screen, and the way out, each apart from the others. */
function Contents({
  close,
  lines,
  onNotMe,
  onSendLink,
  linkCopied,
  onStartOver,
  language,
  onLanguage,
  holdsCards,
  onLeave
}: Omit<MenuProps, 'maxHeight'> & { close: () => void }) {
  const words = useWords().room
  const [showsOrder, setShowsOrder] = useState(false)
  const thenClose = (act: Act) => () => {
    close()
    return act()
  }
  return (
    <>
      <div className="close">
        <Button look="plain" onPress={close}>
          {words.close}
        </Button>
      </div>
      <div className="scrolls">
        {(!!lines?.length || onSendLink || onStartOver) && (
          <section className="shared">
            {lines && (
              <Paper lines={lines} onNotMe={onNotMe && thenClose(onNotMe)} />
            )}
            {onSendLink && (
              <Button look="plain" onPress={onSendLink}>
                {linkCopied ? words.linkCopied : words.sendLink}
              </Button>
            )}
            {onStartOver && (
              <Button look="plain" onPress={thenClose(onStartOver)}>
                {words.startOver}
              </Button>
            )}
          </section>
        )}
        <section className="yours">
          <div className="first-line">
            {' '}
            <Button
              look="plain"
              isExpanded={showsOrder}
              onPress={() => setShowsOrder(!showsOrder)}
            >
              {words.orderOfHands}
            </Button>
            {onLanguage && (
              <LanguageSwitch language={language} onLanguage={onLanguage} />
            )}
          </div>
          {showsOrder && <OrderOfHands />}
        </section>
      </div>
      <WayOut holdsCards={holdsCards} onLeave={onLeave} />
    </>
  )
}

/** Whoever would fold by leaving is asked first. */
function WayOut({
  holdsCards,
  onLeave
}: {
  holdsCards: boolean
  onLeave: Act
}) {
  const words = useWords().room
  const [isAsking, setAsking] = useState(false)
  if (!holdsCards || !isAsking)
    return (
      <section className="way-out">
        <Button
          key="leave"
          look="plain"
          onPress={holdsCards ? () => setAsking(true) : onLeave}
        >
          {words.leave}
        </Button>
      </section>
    )
  return (
    <section className="way-out">
      <div className="fold">
        <Button key="fold" look="plain" onPress={onLeave}>
          {words.foldAndLeave}
        </Button>
        <small>{words.chipsStay}</small>
      </div>
      <Button key="stay" look="plain" onPress={() => setAsking(false)}>
        {words.stay}
      </Button>
    </section>
  )
}
