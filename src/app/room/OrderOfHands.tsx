import { useEffect, useRef } from 'react'
import { Link } from 'react-aria-components/Link'
import { useWords } from '../table/words.ts'

/** The suits in the order of their pictures (src/sprite.ts), which is also from the lowest to the highest. */
const SUITS = 'chds'
const isRed = (suit: number) => suit === 1 || suit === 2

/** One of each, in the order of the words. */
const EXAMPLES = [
  '10s Js Qs Ks As',
  '5h 6h 7h 8h 9h',
  '9s 9d 9h 9c',
  'Ks Kd Kh 4c 4s',
  '2d 6d 9d Jd Ad',
  '6c 7d 8s 9h 10c',
  'Qs Qd Qc',
  'Js Jh 4d 4c',
  'As Ac',
  'Kd'
]

function Suit({ suit }: { suit: number }) {
  return (
    <svg className={`suit ${isRed(suit) ? 'r' : 'k'}`} aria-hidden="true">
      <use href={`#s${suit}`} />
    </svg>
  )
}

function Example({ cards }: { cards: string }) {
  return (
    <span className="example">
      {cards.split(' ').map(card => {
        const suit = SUITS.indexOf(card.at(-1)!)
        return (
          <span key={card} data-red={isRed(suit) || undefined}>
            {card.slice(0, -1)}
            <Suit suit={suit} />
          </span>
        )
      })}
    </span>
  )
}

/** What beats what, with an example of each. It comes into view when it opens. */
export function OrderOfHands() {
  const words = useWords().room
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => list.current?.scrollIntoView({ block: 'start' }), [])
  return (
    <ol className="order-of-hands" ref={list}>
      {words.hands.map((hand, i) => (
        <li key={hand}>
          <span>{hand}</span>
          <Example cards={EXAMPLES[i]} />
        </li>
      ))}
      <li className="small-print">{words.lowestStraight}</li>
      <li className="small-print">
        {words.suitsDecide}
        <span className="example">
          <Suit suit={3} /> &gt; <Suit suit={2} /> &gt; <Suit suit={1} /> &gt;{' '}
          <Suit suit={0} />
        </span>
      </li>
      <li className="credit" lang="en">
        <p>
          Card faces:{' '}
          <Link
            href="https://code.google.com/archive/p/vectorized-playing-cards/"
            target="_blank"
            rel="noreferrer"
          >
            Vectorized Playing Cards 1.3
          </Link>
          , copyright 2011 Chris Aguilar, used under the{' '}
          <Link
            href="https://www.gnu.org/licenses/lgpl-3.0.html"
            target="_blank"
            rel="noreferrer"
          >
            LGPL 3
          </Link>
          .
        </p>
      </li>
    </ol>
  )
}
