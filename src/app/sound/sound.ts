/** What there are recordings of. */
export type Recording = 'chip' | 'thud' | 'card' | 'shove' | 'riffle' | 'knock'

/** One recording, played once. */
export interface Knock {
  recording: Recording
  /** In milliseconds, from the moment the things set off. */
  at: number
  loud: number
  /** 1 is as it was recorded. */
  speed: number
  /** So many decibels less of what's bright in it. */
  dull: number
}
/** What is heard of the things that come to rest together, or of somebody's knuckles. */
export interface Sound {
  things: string[]
  /** A completed contact in place, independent of a flight. */
  contact?: true
  /** From -1, all the way left, to 1. */
  side: number
  /** In the order they're heard in. */
  knocks: Knock[]
}
/** A number from 0 up to 1. */
export type Random = () => number
