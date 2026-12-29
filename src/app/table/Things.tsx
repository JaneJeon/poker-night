import { memo } from 'react'
import { CardBack } from '../draw/CardBack.tsx'
import { CardFace } from '../draw/CardFace.tsx'
import { ChipPicture } from '../draw/ChipPicture.tsx'
import { isRed } from '../draw/rank.ts'
import { spotOf } from '../layout/spot.ts'
import { at } from '../things/place.ts'
import {
  DECK,
  HIGH,
  type Card,
  type Chip,
  type Thing
} from '../things/thing.ts'
import { useLayout, useTable } from './context.ts'
import './things.css'

/** At most this many cards are ever dealt in one hand, and one more shows on top of the deck. The ones below never move. */
const EVER_DEALT = 28
const isEverSeen = (t: Thing) =>
  t.is === 'chip' || t.place !== 'deck' || t.spot >= DECK - EVER_DEALT - 1

/** Every chip and card there is, each drawn once, in one layer. When one of them changes its place it goes there by itself. */
export function Things() {
  const things = useTable(s => s.things)
  return (
    <div className="things">
      {things.filter(isEverSeen).map(t => (
        <OneThing key={t.id} thing={t} />
      ))}
    </div>
  )
}

const OneThing = memo(function OneThing({ thing }: { thing: Thing }) {
  const layout = useLayout()
  const trip = useTable(s => s.trips.get(thing.id))
  const dealer = useTable(s => s.table?.dealer ?? null)
  const held = thing.place === 'fingers'
  const hand = useTable(s => (held ? s.hand : null))
  const spot = spotOf(layout, thing, { dealer, hand })
  // Everything is drawn as large as it is in front of you, and scaled down where it lies further away.
  const full = thing.is === 'chip' ? layout.mine.stacks : layout.mine.open
  const style: React.CSSProperties = {
    width: full.size,
    transform: `translate(${spot.x}px, ${spot.y}px) scale(${spot.width / full.size})`,
    zIndex: trip ? spot.z + 1000 : spot.z,
    transitionDuration: `${trip?.ms ?? 0}ms`,
    transitionDelay: `${trip?.delay ?? 0}ms`
  }
  return (
    <div
      className="thing"
      data-id={thing.id}
      data-at={at(thing.place)}
      style={style}
    >
      {thing.is === 'chip' ? (
        <ChipOnTable chip={thing} flies={!!trip} />
      ) : (
        <CardOnTable card={thing} flies={!!trip} />
      )}
    </div>
  )
})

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

/** A card that travels shows its back until it has landed. */
function CardOnTable({ card, flies }: { card: Card; flies: boolean }) {
  const { bigLetters } = useLayout()
  const me = useTable(s => s.table?.me)
  const facesYou = card.place === `hand:${me}` || card.place === 'spots'
  const showsFace = card.face !== null && !flies && (card.up || facesYou)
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
