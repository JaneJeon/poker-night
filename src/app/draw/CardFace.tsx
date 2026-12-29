import courts from '../../../art/courts.webp'
import { BIG_FIGURES, FIGURES } from './figures.ts'
import { PIPS } from './pips.ts'
import { rankOf, suitOf } from './rank.ts'

const ACE_OF_SPADES = 51
const COURTS = ['J', 'Q', 'K']

/** `big` is the deck with letters you can read at arm's length, for a small screen. */
export function CardFace({ card, big }: { card: number; big: boolean }) {
  return (
    <svg viewBox="0 0 100 140" aria-hidden="true">
      {big ? <BigFace card={card} /> : <StandardFace card={card} />}
    </svg>
  )
}

interface PipProps {
  suit: number
  x: number
  y: number
  size: number
}
/** One suit sign. In the lower half it stands on its head. */
function Pip({ suit, x, y, size }: PipProps) {
  const turn = y > 70 ? `rotate(180 ${x} ${y}) ` : ''
  return (
    <use
      href={`#s${suit}`}
      width={size}
      height={size}
      transform={`${turn}translate(${x - size / 2} ${y - size / 2})`}
    />
  )
}

interface MiddleProps {
  card: number
  size: number
  /** How far the side columns are from the left edge. */
  column: number
  /** How much closer together the rows are than on a standard card. */
  squeeze: number
}
function Pips({ card, size, column, squeeze }: MiddleProps) {
  const suit = suitOf(card)
  return PIPS[rankOf(card)]?.flatMap(row => {
    const y = 70 + (row.y - 70) * squeeze
    const columns = row.sides ? [column, 100 - column] : [50]
    return columns.map(x => (
      <Pip key={`${x} ${y}`} suit={suit} x={x} y={y} size={size} />
    ))
  })
}

interface CourtProps {
  card: number
  x: number
  y: number
  width: number
  height: number
}
/** Jack, queen or king, out of the one picture that has all twelve. */
function Court({ card, ...frame }: CourtProps) {
  const row = COURTS.indexOf(rankOf(card))
  return (
    <svg
      {...frame}
      viewBox={`${suitOf(card) * 280} ${row * 455} 280 455`}
      preserveAspectRatio="none"
      overflow="hidden"
    >
      <image href={courts} width="1120" height="1365" />
    </svg>
  )
}
const isCourt = (card: number) => COURTS.includes(rankOf(card))

// The corner signs are smaller drawings of their own, each scaled to what the real deck shows. Clubs are wider, so their columns stand
// closer in.
const SUITS = [
  { corner: 5, column: 27.6, width: 0.407, height: 0.417 },
  { corner: 1, column: 25, width: 0.41, height: 0.443 },
  { corner: 6, column: 25, width: 0.41, height: 0.41 },
  { corner: 4, column: 25, width: 0.352, height: 0.44 }
]
function StandardFace({ card }: { card: number }) {
  const suit = suitOf(card)
  const { corner, column, width, height } = SUITS[suit]
  const at = `translate(${8.1 - 13.5 * width} ${28.4 - 13.5 * height})`
  const index = (
    <>
      <path transform="scale(.05)" d={FIGURES[rankOf(card)]} />
      <use
        href={`#s${corner}`}
        width="27"
        height="27"
        transform={`${at} scale(${width} ${height})`}
      />
    </>
  )
  return (
    <>
      <BothCorners>{index}</BothCorners>
      {card === ACE_OF_SPADES ? (
        <use href="#ace" width="100" height="140" />
      ) : isCourt(card) ? (
        <>
          <Court card={card} x={15} y={13.7} width={70} height={112.6} />
          <path
            d="M14.8 13.5H85.2V126.5H14.8z"
            fill="none"
            stroke="#0c2668"
            strokeWidth="1"
          />
        </>
      ) : (
        <Pips
          card={card}
          size={suit === 3 ? 28.1 : 27}
          column={column}
          squeeze={1}
        />
      )}
    </>
  )
}

function BigFace({ card }: { card: number }) {
  const rank = rankOf(card)
  return (
    <>
      <BothCorners>
        <path
          d={BIG_FIGURES[rank]}
          transform="translate(13.2 7.4)"
          fill="none"
          stroke="currentColor"
          strokeWidth={isCourt(card) || rank === 'A' ? 2.8 : 2.6}
        />
        <Pip suit={suitOf(card)} x={12.9} y={47.5} size={21.5} />
      </BothCorners>
      {card === ACE_OF_SPADES ? (
        <use
          href="#ace"
          width="100"
          height="140"
          transform="translate(27.5 38.5) scale(.45)"
        />
      ) : isCourt(card) ? (
        <Court card={card} x={25.4} y={28.6} width={49.2} height={82.8} />
      ) : (
        <Pips card={card} size={12.6} column={36.5} squeeze={0.66} />
      )}
      <rect
        x="25.4"
        y="28.6"
        width="49.2"
        height="82.8"
        rx=".8"
        fill="none"
        stroke="#1d4693"
        strokeWidth=".9"
      />
    </>
  )
}

const BothCorners = ({ children }: { children: React.ReactNode }) => (
  <>
    {children}
    <g transform="rotate(180 50 70)">{children}</g>
  </>
)
