import { Button as AriaButton } from 'react-aria-components/Button'
import { Dialog } from 'react-aria-components/Dialog'
import { Modal, ModalOverlay } from 'react-aria-components/Modal'
import type { RoomWords } from '../words/room-words.ts'
import { LanguageSwitch, type Language } from './Language.tsx'
import { Paper, type Loan, type PaperLine } from './Paper.tsx'
import { Way } from './Title.tsx'
import './room.css'

export interface CornerProps {
  words: RoomWords
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  language: Language
  onLanguage: (language: Language) => void
  /** Empty in single player, which has no paper and no link. */
  lines: PaperLine[]
  loans?: Loan[]
  me: string | null
  singlePlayer: boolean
  /** You hold cards in a running hand, so leaving lays them down. */
  holdsCards: boolean
  /** The link was just copied, and the button says so. */
  linkCopied?: boolean
  onSendLink: () => void | Promise<void>
  onStartAfresh: () => void | Promise<void>
  onLeave: () => void | Promise<void>
}

/** The sign that opens the corner: three lines and no word, because everybody knows it. */
export function CornerSign({
  words,
  onPress
}: {
  words: RoomWords
  onPress: () => void
}) {
  return (
    <AriaButton
      className="corner-sign"
      aria-label={words.corner}
      onPress={onPress}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 6h18M3 12h18M3 18h18" />
      </svg>
    </AriaButton>
  )
}

/** The corner as a sheet over the far side of the table. Pressing beside it, or Escape, closes it. */
export function Corner(props: CornerProps) {
  return (
    <ModalOverlay
      className="corner-under"
      isDismissable
      isOpen={props.isOpen}
      onOpenChange={props.onOpenChange}
    >
      <Modal className="corner">
        <Dialog className="corner-sheet" aria-label={title(props)}>
          <CornerContents {...props} />
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

/** What belongs to the table as a whole and to nothing on it: the paper, the link, the order of hands, your language, and, apart
 * from the rest, the way out. Nothing in here acts on a chip, a card or somebody's place. */
export function CornerContents(props: CornerProps) {
  const { words } = props
  return (
    <>
      <header>
        <h2>{title(props)}</h2>
        <AriaButton className="close" onPress={() => props.onOpenChange(false)}>
          {words.close}
        </AriaButton>
      </header>
      {!props.singlePlayer && (
        <>
          <Paper
            words={words}
            heading={words.wonSoFar}
            lines={props.lines}
            loans={props.loans}
            me={props.me}
          />
          <Way look="light" onPress={props.onSendLink}>
            {props.linkCopied ? words.linkCopied : words.sendLink}
          </Way>
        </>
      )}
      <OrderOfHands words={words} />
      <LanguageSwitch language={props.language} onLanguage={props.onLanguage} />
      {props.singlePlayer && (
        <Way look="light" onPress={props.onStartAfresh}>
          {words.startAfresh}
        </Way>
      )}
      <div className="apart">
        <Way look="dark" onPress={props.onLeave}>
          {props.holdsCards ? words.foldAndLeave : words.leave}
        </Way>
      </div>
    </>
  )
}

const title = ({ words, lines, me, singlePlayer }: CornerProps) =>
  singlePlayer
    ? words.singlePlayer
    : lines.map(l => (l.id === me ? words.you : l.name)).join(', ')

function OrderOfHands({ words }: { words: RoomWords }) {
  return (
    <section className="order">
      <h3>{words.orderOfHands}</h3>
      <ol>
        {words.hands.map(hand => (
          <li key={hand}>{hand}</li>
        ))}
      </ol>
      <p>{words.suitsDecide}</p>
      <p>{words.lowestStraight}</p>
    </section>
  )
}
