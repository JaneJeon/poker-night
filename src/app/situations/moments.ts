// The moments of an evening worth looking at, found by playing until they come up.
import { evening, type Moment } from './evening.ts'
import { between, type Said } from '../things/said.ts'

const YOU = 'p0'
const others = (t: Said) => t.hand!.seats.filter(s => s.id !== YOU)

/** What makes each moment that moment, as you see it. */
const LOOKS_LIKE = {
  'before the first hand': t => t.players.length === 4 && !t.hand,
  'four dealt': t => !!t.hand && t.hand.seats.every(s => !s.ready),
  'two shown, others choosing': t =>
    t.hand?.street === 0 && t.hand.seats.some(s => s.ready) && !t.hand.due,
  'the deck is awaited': t => !between(t) && t.hand!.due,
  'your turn, nothing bet': t => !!t.options?.check,
  'your turn, a bet to call': t => !!t.options?.call,
  'you raised': t =>
    t.hand?.by === YOU &&
    others(t).some(s => !s.folded && s.bet < t.hand!.high),
  'the last round': t => t.hand?.street === 3 && !between(t),
  'hands compared': t => !!t.hand?.over?.showdown,
  'everybody else folded': t => !!t.hand?.over && !t.hand.over.showdown
} satisfies Record<string, (t: Said) => boolean>

export type MomentName = keyof typeof LOOKS_LIKE
export const MOMENTS = Object.keys(LOOKS_LIKE) as MomentName[]

/** The first time each of them happens, over as many evenings as it takes. */
export function moments(people = 4): Map<MomentName, Said> {
  const found = new Map<MomentName, Said>()
  for (let seed = 1; found.size < MOMENTS.length && seed < 200; seed++)
    for (const moment of evening({ seed, people, hands: 6 }))
      note(found, moment)
  return found
}
function note(found: Map<MomentName, Said>, moment: Moment) {
  const said = moment(YOU)
  for (const name of MOMENTS)
    if (!found.has(name) && LOOKS_LIKE[name](said)) found.set(name, said)
}
