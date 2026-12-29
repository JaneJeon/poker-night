// How long each thing travels, and when it sets off. A thing is on its way until then, and what depends on it waits: numbers, faces, lit
// names, sounds.
import type { Act } from '../things/moves.ts'
import { at } from '../things/place.ts'
import type { Moved, Settled } from '../things/settle.ts'
import { cardsIn } from '../things/thing.ts'

/** In milliseconds, from the moment the step begins. */
export interface Trip {
  delay: number
  ms: number
  /** A card off the deck shows its back until it has landed. */
  covered?: true
  /** A speculative or cancelled movement is not an accepted contact. */
  sound?: 'pending' | 'silent'
}
export const lands = (t: Trip) => t.delay + t.ms

/** The same duration used for a small change of place on the drawn table. */
export const SHIFTS = 120

/** One card at a time, clockwise, as at a table. */
const BETWEEN_CARDS: Partial<Record<Act, number>> = { deal: 125, card: 340 }
const CARD_FLIES = 420
const CHIP_FLIES = 420
const SHORT = 260
/** The change for a payment follows the first half. */
const OTHER_HALF = 240
const PILE_SLIDES = 900

export function trips(
  { moved, things }: Pick<Settled, 'moved' | 'things'>,
  act: Act,
  explicitExchange = false
): Map<string, Trip> {
  if (act === 'look') return new Map()
  if (act === 'deck')
    return new Map(
      cardsIn(things, 'deck').map(c => [c.id, { delay: 0, ms: SHIFTS }])
    )
  let cards = 0
  const giver = moved.find(m => at(m.from) === 'stacks')?.from
  return new Map(
    moved.map(m => {
      const isCard = m.id.startsWith('card')
      return [
        m.id,
        {
          ...(isCard
            ? cardTrip(m, act, cards++)
            : chipTrip(m, act, giver ?? null, explicitExchange)),
          ...(act === 'refused' || act === 'home'
            ? { sound: 'silent' as const }
            : {})
        }
      ]
    })
  )
}

const cardTrip = (m: Moved, act: Act, nth: number): Trip => {
  const trip = { delay: nth * (BETWEEN_CARDS[act] ?? 0), ms: CARD_FLIES }
  return m.from === 'deck' ? { ...trip, covered: true } : trip
}
function chipTrip(
  m: Moved,
  act: Act,
  giver: string | null,
  explicitExchange: boolean
): Trip {
  if (act === 'win') return { delay: 0, ms: PILE_SLIDES }
  if (act === 'exchange' && !explicitExchange && m.from !== giver)
    return { delay: OTHER_HALF, ms: CHIP_FLIES }
  const near = act === 'home' || act === 'bet' || act === 'gather'
  return { delay: 0, ms: near ? SHORT : CHIP_FLIES }
}
