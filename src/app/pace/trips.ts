// How long each thing travels, and when it sets off. A thing is on its way until then, and what depends on it waits: numbers, faces, lit
// names, sounds.
import type { Act } from '../things/moves.ts'
import type { Moved, Settled } from '../things/settle.ts'
import { cardsIn, chipsIn, type Things } from '../things/thing.ts'
import type { ChipPlace } from '../things/place.ts'

/** In milliseconds, from the moment the step begins. */
export interface Trip {
  delay: number
  ms: number
  /** A card off the deck shows its back until it has landed. */
  covered?: true
  /** The collection or return of the cards before a deal. */
  returning?: true
  /** The thing is changing spots without leaving its place. */
  within?: true
  /** A speculative or cancelled movement is not an accepted contact. */
  sound?: 'pending' | 'silent'
}
export const lands = (t: Trip) => t.delay + t.ms

/** Chips still in this place, including those changing spots within it. */
export const presentChips = (
  things: Things,
  place: ChipPlace,
  going: ReadonlyMap<string, Trip>
) =>
  chipsIn(things, place).filter(
    chip => !going.has(chip.id) || going.get(chip.id)?.within
  )

/** The same duration used for a small change of place on the drawn table. */
export const SHIFTS = 120

/** One card at a time, clockwise, as at a table. */
const BETWEEN_CARDS: Partial<Record<Act, number>> = { deal: 125, card: 340 }
const CARD_FLIES = 420
const CHIP_FLIES = 420
const SHORT = 260
const PILE_SLIDES = 900

export function trips(
  { moved, things }: Pick<Settled, 'moved' | 'things'>,
  act: Act
): Map<string, Trip> {
  if (act === 'look') return new Map()
  if (act === 'deck')
    return new Map(
      cardsIn(things, 'deck').map(c => [c.id, { delay: 0, ms: SHIFTS }])
    )
  let cards = 0
  return new Map(
    moved.map(m => {
      const isCard = m.id.startsWith('card')
      return [
        m.id,
        {
          ...(isCard ? cardTrip(m, act, cards++) : chipTrip(act)),
          ...(!isCard && m.from === m.to ? { within: true as const } : {}),
          ...(act === 'refused' || act === 'home'
            ? { sound: 'silent' as const }
            : {})
        }
      ]
    })
  )
}

const cardTrip = (m: Moved, act: Act, nth: number): Trip => {
  if (act === 'tidy' || act === 'return')
    return {
      delay: 0,
      ms: act === 'return' ? 320 : CARD_FLIES,
      returning: true
    }
  const trip = { delay: nth * (BETWEEN_CARDS[act] ?? 0), ms: CARD_FLIES }
  return m.from === 'deck' ? { ...trip, covered: true } : trip
}
function chipTrip(act: Act): Trip {
  if (act === 'win') return { delay: 0, ms: PILE_SLIDES }
  const near = act === 'home' || act === 'bet' || act === 'gather'
  return { delay: 0, ms: near ? SHORT : CHIP_FLIES }
}
