// How chips, cards and knuckles sound on a table with a cloth over it: which recordings, when, how loud and how dull.
import type { Knock, Random } from './sound.ts'

type Way = Omit<Knock, 'at'>
const ON_CHIPS: Way = { recording: 'chip', loud: 0.6, speed: 1, dull: 0 }
/** The cloth takes the brightness from a chip, and the table under it gives a little. */
const ON_CLOTH: Way[] = [
  { recording: 'chip', loud: 0.42, speed: 0.93, dull: 11 },
  { recording: 'thud', loud: 0.5, speed: 1, dull: 6 }
]
const CARD: Way = { recording: 'card', loud: 0.36, speed: 1, dull: 0 }
const SWEEP: Way = { recording: 'shove', loud: 0.34, speed: 1, dull: 0 }
const KNUCKLES: Way = { recording: 'knock', loud: 0.51, speed: 0.9, dull: 9 }
const TABLE_GIVES: Way = { recording: 'thud', loud: 0.42, speed: 0.85, dull: 5 }

const play = (way: Way, at: number, loud = 1): Knock => {
  return { ...way, at, loud: way.loud * loud }
}
/** A number near 1, at most this far from it. */
const uneven = (random: Random, by: number) => 1 + (random() * 2 - 1) * by

export const chipsTakenUp = (at: number) => [play(ON_CHIPS, at, 0.5)]

/** A quick sweep through the stack gives a few separate clicks. A mouse wobble
 * must not pile up a new recording on each pointer frame. */
export function gripClicks() {
  const gap = 60
  let last = -Infinity
  return () => {
    const now = performance.now()
    if (now - last < gap) return false
    last = now
    return true
  }
}

export const chipContact = (onCloth: boolean, at: number, loud = 0.95) =>
  (onCloth ? ON_CLOTH : [ON_CHIPS]).map(way => play(way, at, loud))

/** The bottom chip meets what it lies on. The ones above it follow in quick, uneven clicks that die away. */
export function chipsPutDown(
  chips: number,
  onCloth: boolean,
  at: number,
  random: Random
): Knock[] {
  let when = at
  const others = Array.from({ length: clicksOf(chips, random) }, (_, i) => {
    when += (34 + i * 9) * uneven(random, 0.45)
    return play(ON_CHIPS, when, 0.75 * 0.8 ** i * uneven(random, 0.25))
  })
  return [...chipContact(onCloth, at), ...others]
}
/** Chips pushed over the cloth rub against each other all the way, until they lie still. */
export function chipsPushed(
  chips: number,
  from: number,
  to: number,
  random: Random
): Knock[] {
  const clicks = clicksOf(chips, random)
  const each = (to - from) / clicks
  const rubbing = Array.from({ length: clicks }, (_, i) => {
    const when = from + (i + random()) * each
    return play(ON_CHIPS, when, 0.75 * uneven(random, 0.25))
  })
  return [...chipContact(true, from), ...rubbing, ...chipContact(true, to)]
}
/** So many clicks can be told apart when this many chips move together. */
function clicksOf(chips: number, random: Random) {
  if (chips < 2) return 0
  const clicks = Math.sqrt(chips) * uneven(random, 0.35) + 0.4
  return Math.min(9, Math.round(clicks))
}

/** Laid down by hand, one right after the other. */
export const cardsLaid = (cards: number, at: number, random: Random) =>
  Array.from({ length: cards }, (_, i) =>
    play(CARD, at + i * 50 * uneven(random, 0.4))
  )
/** A few card edges flex together, or spring back against the cloth. */
export const cardEdge = (settles: boolean): Knock =>
  play(
    { ...CARD, speed: settles ? 1 : 0.95, dull: settles ? 2 : 4 },
    0,
    settles ? 0.8 : 0.65
  )

/** Swept together over the cloth, and the last one comes to rest. */
export function cardsSwept(cards: number, from: number, to: number): Knock[] {
  const sweeps = Math.min(3, Math.ceil(cards / 10))
  const sweeping = Array.from({ length: sweeps }, (_, i) =>
    play(SWEEP, from + i * 90)
  )
  return [...sweeping, play(CARD, to)]
}

/** Twice, the second time a little softer. */
export function knuckles(random: Random): Knock[] {
  const again = 200 + random() * 40
  return [
    play(KNUCKLES, 0),
    play(TABLE_GIVES, 0),
    play(KNUCKLES, again, 0.73),
    play(TABLE_GIVES, again)
  ]
}
