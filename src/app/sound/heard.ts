// What is heard of a table: everything that comes to rest, once, from where it lies, and knuckles for a check. Nothing else.
import type { Layout } from '../layout/layout.ts'
import { chipSpot, spotOf, type Spot } from '../layout/spot.ts'
import { lands, type Trip } from '../pace/trips.ts'
import { aroundOf } from '../state/around.ts'
import type { TableState } from '../state/state.ts'
import { at, whose, type Place } from '../things/place.ts'
import { HIGH, type Thing } from '../things/thing.ts'
import {
  cardEdge,
  cardsLaid,
  cardsSwept,
  chipsPushed,
  chipsPutDown,
  chipsTakenUp,
  knuckles
} from './knocks.ts'
import type { Knock, Random, Sound } from './sound.ts'

const WIDE = 0.7 // how far to the side the edge of the screen is heard
const OTHERS = 0.55 // how loud other people are, next to you

/** What's heard of everything that has begun between these two moments. */
export function heard(
  was: TableState,
  now: TableState,
  layout: Layout,
  random: Random
): Sound[] {
  if (was.soundEpoch !== now.soundEpoch) return []
  const soundFrom = (spots: Spot[], isYours: boolean, knocks: Knock[]) => {
    const sum = spots.reduce((sum, s) => sum + s.x + s.width / 2, 0)
    const loud = isYours ? 1 : OTHERS
    return {
      side: Math.max(
        -WIDE,
        Math.min(WIDE, ((2 * sum) / spots.length / layout.width - 1) * WIDE)
      ),
      knocks: knocks.map(k => ({ ...k, loud: k.loud * loud }))
    }
  }
  const arrivals = arriving(was, now, layout).map(group => {
    const spots = group.map(a => a.spot)
    const isYours = group.some(a => concerns(a, layout.me))
    const things = group.map(a => a.thing.id)
    return { things, ...soundFrom(spots, isYours, knocksOf(group, random)) }
  })
  const checks = checked(was, now).map(id => {
    const stacks = { place: `stacks:${id}`, kind: 'red', spot: 0 } as const
    const spots = [chipSpot(layout, stacks, aroundOf(now, null))]
    const isYours = id === layout.me
    return { things: [], ...soundFrom(spots, isYours, knuckles(random)) }
  })
  const contact = now.contact
  if (contact && contact !== was.contact) {
    const things = now.things.filter(t => contact.ids.includes(t.id))
    if (contact.kind === 'card turn') {
      // Each person turns their own cards. Hear the cuts from that person's side.
      const groups = [...new Set(things.map(c => c.place))].map(place => {
        const own = things.filter(c => c.place === place)
        const spots = own.map(c => spotOf(layout, c, aroundOf(now, c)))
        return {
          contact: true,
          things: own.map(c => c.id),
          ...soundFrom(
            spots,
            whose(place) === layout.me,
            cardsLaid(own.length, 0, random)
          )
        }
      })
      return [...arrivals, ...checks, ...groups]
    }
    if (things.length) {
      const spots = things.map(t => spotOf(layout, t, aroundOf(now, t)))
      return [
        ...arrivals,
        ...checks,
        {
          contact: true,
          things: things.map(t => t.id),
          ...soundFrom(
            spots,
            true,
            contact.kind === 'chip part'
              ? chipsTakenUp(0)
              : [cardEdge(contact.kind === 'card settle')]
          )
        }
      ]
    }
  }
  return [...arrivals, ...checks]
}

/** One thing that has just set off. */
interface Arrival {
  thing: Thing
  from: Place
  trip: Trip
  /** Where it will lie. */
  spot: Spot
}
/** What has just set off, put together by where and when it lands. */
function arriving(was: TableState, now: TableState, layout: Layout) {
  const groups = new Map<string, Arrival[]>()
  now.things.forEach((thing, i) => {
    const trip = now.trips.get(thing.id)
    if (!trip || trip.sound === 'silent' || trip === was.trips.get(thing.id))
      return
    const before = was.things[i]
    const from = spotOf(layout, before, aroundOf(was, before))
    const spot = spotOf(layout, thing, aroundOf(now, thing))
    if (from.x === spot.x && from.y === spot.y && staysAsItIs(before, thing))
      return
    const together = `${thing.is} ${thing.place} ${lands(trip)} ${trip.sound ?? ''} ${now.soundAct === 'ante' ? before.place : ''}`
    const group = groups.get(together) ?? []
    group.push({
      thing,
      from: before.place,
      trip,
      spot: thing.place === 'fingers' ? from : spot
    })
    groups.set(together, group)
  })
  return [...groups.values()]
}

/** Touched and let go, or one of the two you chose: that one already lies where it'll be open. A card that's folded where it lies is turned over. */
const staysAsItIs = (before: Thing, now: Thing) =>
  before.place === now.place ||
  (before.place === 'spots' && at(now.place) === 'open')

const ONLY_YOURS: Place[] = ['fingers', 'cloth', 'spots']
const concerns = ({ thing, from }: Arrival, me: string) =>
  [from, thing.place].some(p => whose(p) === me || ONLY_YOURS.includes(p))

const EARLY = 20 // the last bit of its way a chip hardly moves any more
const PUSHES = 120 // until a hand has reached the pile and pushes it
const SLIDES = 140 // so long a card slides over the cloth before it lies still
const ONE_BY_ONE = 3 // more cards than this are swept together

function knocksOf(group: Arrival[], random: Random): Knock[] {
  const [{ thing, from, trip }] = group
  const n = group.length
  const before = (ms: number) => Math.max(trip.delay, lands(trip) - ms)
  if (thing.is === 'card')
    return n > ONE_BY_ONE
      ? cardsSwept(n, trip.delay + 60, before(50))
      : cardsLaid(n, before(SLIDES), random)
  if (thing.place === 'fingers') return chipsTakenUp(trip.delay)
  if (from === 'heap' && at(thing.place) === 'won')
    return chipsPushed(n, trip.delay + PUSHES, before(EARLY), random)
  const onCloth = group.some(a => a.thing.spot % HIGH === 0)
  return chipsPutDown(n, onCloth, before(EARLY), random)
}

/** Who has just checked. Whoever comes back to a table doesn't hear what was said there before: that isn't a step. */
function checked(was: TableState, now: TableState) {
  if (!now.quiet || now.soundAct !== 'say' || now.table === was.table) return []
  const before = new Map(was.table?.hand?.seats.map(s => [s.id, s.last?.k]))
  const seats = now.table?.hand?.seats ?? []
  return seats
    .filter(s => s.last?.k === 'check' && before.get(s.id) !== 'check')
    .map(s => s.id)
}
