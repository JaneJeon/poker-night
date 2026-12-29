import { memo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { CardBack } from '../draw/CardBack.tsx'
import { CardFace } from '../draw/CardFace.tsx'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { isRed } from '../draw/rank.ts'
import { spotOf } from '../layout/spot.ts'
import { shown } from '../signs/end.ts'
import { comingBack } from '../signs/landings.ts'
import { carriesCard } from '../state/grip.ts'
import type { TableState } from '../state/state.ts'
import { at } from '../things/place.ts'
import {
  DECK,
  HIGH,
  type Card,
  type Chip,
  type Thing
} from '../things/thing.ts'
import { aroundOf } from '../state/around.ts'
import { useLayout, useTable } from './context.ts'
import './things.css'

/** At most this many cards are ever dealt in one hand, and one more shows on top of the deck. The ones below never move. */
const EVER_DEALT = 28
const isEverSeen = (t: Thing) =>
  t.is === 'chip' || t.place !== 'deck' || t.spot >= DECK - EVER_DEALT - 1

/** Every chip and card there is, each drawn once, in one layer. When one of them changes its place it goes there by itself. */
export function Things() {
  const things = useTable(s => s.things)
  const table = useTable(s => s.table)
  const back = useTable(useShallow(s => comingBack(s, s.target?.place ?? null)))
  const ends = table ? Object.values(shown(table)) : []
  const lifted = new Set(ends.flatMap(hand => hand.lifted))
  const shaded = new Set(ends.flatMap(hand => hand.shaded))
  return (
    <div className="things">
      {things.filter(isEverSeen).map(t => {
        const face = t.is === 'card' ? t.face : null
        return (
          <OneThing
            key={t.id}
            thing={t}
            raised={face === null ? back.includes(t.id) : lifted.has(face)}
            shaded={face !== null && shaded.has(face)}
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
}
const OneThing = memo(function OneThing(props: OneThingProps) {
  const { thing, raised, shaded } = props
  const layout = useLayout()
  const trip = useTable(s => s.trips.get(thing.id))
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
    transitionDuration: `${trip?.ms ?? (isHeld ? 0 : SHIFTS)}ms`,
    transitionDelay: `${trip?.delay ?? 0}ms`
  }
  return (
    <div
      className="thing"
      data-id={thing.id}
      data-at={at(thing.place)}
      data-shaded={shaded}
      style={style}
    >
      {thing.is === 'chip' ? (
        <ChipOnTable chip={thing} flies={!!trip} />
      ) : (
        <CardOnTable card={thing} covered={!!trip?.covered} />
      )}
    </div>
  )
})
/** Being lifted a little, or making room, in milliseconds. */
const SHIFTS = 120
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

function CardOnTable({ card, covered }: { card: Card; covered: boolean }) {
  const { bigLetters } = useLayout()
  const me = useTable(s => s.table?.me)
  const facesYou = card.place === `hand:${me}` || card.place === 'spots'
  const showsFace = card.face !== null && !covered && (card.up || facesYou)
  return (
    <div className="card" data-side={showsFace ? 'face' : 'back'}>
      <div className="back">
        <CardBack />
      </div>
      {card.face !== null && (
        <div className={`face ${isRed(card.face) ? 'red' : 'black'}`}>
          <CardFace card={card.face} big={bigLetters} />
        </div>
      )}
    </div>
  )
}
