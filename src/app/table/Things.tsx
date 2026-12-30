import { memo, useLayoutEffect, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CardBack } from '../draw/CardBack.tsx'
import { CardFace } from '../draw/CardFace.tsx'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { isRed } from '../draw/rank.ts'
import { spotOf } from '../layout/spot.ts'
import { shown } from '../signs/end.ts'
import { comingBack } from '../signs/landings.ts'
import { peekCards } from '../state/peek.ts'
import { liftedChips } from '../state/lifted.ts'
import { carriesCard } from '../state/grip.ts'
import type { TableState } from '../state/state.ts'
import { at, whose } from '../things/place.ts'
import {
  HIGH,
  isCard,
  type Card,
  type Chip,
  type Thing
} from '../things/thing.ts'
import { aroundOf } from '../state/around.ts'
import { SHIFTS } from '../pace/trips.ts'
import { useLayout, useTable } from './context.ts'
import './things.css'

/** Every chip and card there is, each drawn once, in one layer. When one of them changes its place it goes there by itself. */
export function Things() {
  const things = useTable(s => s.things)
  const table = useTable(s => s.table)
  const back = useTable(useShallow(s => comingBack(s, s.target?.place ?? null)))
  const unsaid = useTable(useShallow(liftedChips))
  const privateCards = useTable(useShallow(s => peekCards(s).map(c => c.id)))
  const peek = useTable(s => s.peek)
  const pulling = useTable(s => s.hand?.grip.is === 'peek' && s.hand.moved)
  const reveal = useTable(s => s.reveal)
  const layer = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!reveal || !table?.hand?.over) return
    const shown = table.hand.over.shown
    const cards = things
      .filter(isCard)
      .filter(c => shown.includes(whose(c.place)))
    let frame = 0
    function check() {
      // A background page may stop getting animation frames. It comes back
      // to cards that already lie face up.
      if (document.hidden) return reveal!(true)
      if (cards.every(c => c.up && faceRead(layer.current, c.id))) {
        reveal!(false)
      } else {
        frame = requestAnimationFrame(check)
      }
    }
    function lookAway() {
      if (!document.hidden) return
      cancelAnimationFrame(frame)
      reveal!(true)
    }
    if (document.hidden) lookAway()
    else frame = requestAnimationFrame(check)
    document.addEventListener('visibilitychange', lookAway)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', lookAway)
    }
  }, [reveal, table, things])
  const ends = table && !reveal ? Object.values(shown(table)) : []
  const lifted = new Set(ends.flatMap(hand => hand.lifted))
  const shaded = new Set(ends.flatMap(hand => hand.shaded))
  return (
    <div className="things" ref={layer}>
      {things.map(t => {
        const face = t.is === 'card' ? t.face : null
        return (
          <OneThing
            key={t.id}
            thing={t}
            raised={
              face === null
                ? back.includes(t.id) || unsaid.includes(t.id)
                : lifted.has(face)
            }
            shaded={face !== null && shaded.has(face)}
            privatePeek={privateCards.includes(t.id)}
            peek={privateCards.includes(t.id) ? peek : 0}
            pulling={pulling && privateCards.includes(t.id)}
          />
        )
      })}
    </div>
  )
}

interface OneThingProps {
  thing: Thing
  raised: boolean
  shaded: boolean
  privatePeek: boolean
  peek: number
  pulling: boolean
}
const OneThing = memo(function OneThing(props: OneThingProps) {
  const { thing, raised, shaded } = props
  const layout = useLayout()
  const trip = useTable(s => s.trips.get(thing.id))
  const snap = useTable(s => s.snap)
  const spot = useTable(
    useShallow(s => spotOf(layout, thing, aroundOf(s, thing, raised)))
  )
  const isHeld = useTable(s => holds(s.hand, thing))
  // Everything is drawn as large as it is in front of you, and scaled down where it lies further away.
  const full = thing.is === 'chip' ? layout.mine.stacks : layout.mine.open
  const style: React.CSSProperties = {
    width: full.size,
    transform: `translate(${spot.x}px, ${spot.y}px) scale(${spot.width / full.size})`,
    zIndex: trip ? spot.z + 1000 : spot.z,
    transitionDuration: `${snap ? 0 : (trip?.ms ?? (isHeld ? 0 : SHIFTS))}ms`,
    transitionDelay: `${trip?.delay ?? 0}ms`
  }
  return (
    <div
      className="thing"
      data-id={thing.id}
      data-at={at(thing.place)}
      data-shaded={shaded}
      data-snap={snap}
      style={style}
    >
      {thing.is === 'chip' ? (
        <ChipOnTable chip={thing} flies={!!trip} />
      ) : (
        <CardOnTable
          card={thing}
          covered={!!trip?.covered}
          privatePeek={props.privatePeek}
          peek={props.peek}
          pulling={props.pulling}
        />
      )}
    </div>
  )
})
const holds = (hand: TableState['hand'], thing: Thing) =>
  thing.place === 'fingers' || (!!hand && carriesCard(hand, thing.id))

function ChipOnTable({ chip, flies }: { chip: Chip; flies: boolean }) {
  const piled = at(chip.place) === 'heap' || at(chip.place) === 'won'
  const first = chip.spot % HIGH === 0
  return (
    <ChipPicture
      kind={chip.kind}
      turn={Number(chip.id.slice(chip.kind.length))}
      shadow={piled || first || flies}
    />
  )
}

interface CardOnTableProps {
  card: Card
  covered: boolean
  privatePeek: boolean
  peek: number
  pulling: boolean
}

function CardOnTable({
  card,
  covered,
  privatePeek,
  peek,
  pulling
}: CardOnTableProps) {
  const { bigLetters } = useLayout()
  const me = useTable(s => s.table?.me)
  const facesYou = card.place === `hand:${me}` || card.place === 'spots'
  const showsFace = card.face !== null && !covered && (card.up || facesYou)
  const edge = privatePeek && !covered && card.face !== null && !showsFace
  const color = card.face !== null && isRed(card.face) ? 'red' : 'black'
  return (
    <div
      className="card-surface"
      data-private-peek={edge}
      data-pulling={pulling}
      style={{ '--peel': edge ? peek : 0 } as React.CSSProperties}
    >
      <div className="card" data-side={showsFace ? 'face' : 'back'}>
        <div className="back">
          <CardBack />
        </div>
        {card.face !== null && (
          <div className={`face ${color}`}>
            <CardFace card={card.face} big={bigLetters} />
          </div>
        )}
      </div>
      {edge && (
        <div className={`peeled-edge ${color}`}>
          <CardFace card={card.face} big={bigLetters} />
        </div>
      )}
    </div>
  )
}

/** Read the presented side, including the rotation and delayed back visibility,
 * rather than the side the next drawing is aiming for. */
function faceRead(layer: HTMLElement | null, id: string): boolean {
  const card = layer?.querySelector(`[data-id="${id}"] .card`)
  const face = card?.querySelector('.face')
  const back = card?.querySelector('.back')
  if (!card || !face || !back || card.getAttribute('data-side') !== 'face')
    return false
  const { transform } = getComputedStyle(card)
  return (
    getComputedStyle(face).visibility === 'visible' &&
    getComputedStyle(back).visibility === 'hidden' &&
    (transform === 'none' || new DOMMatrixReadOnly(transform).m11 >= 0.999)
  )
}
