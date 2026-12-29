// Nothing at a real table sounds the same twice. There are many recordings of every kind of knock, they come in a new order each
// time, and each is played a little faster or slower, louder or softer, brighter or duller.
import cuts from '../../../art/cuts.json'
import type { Random, Recording } from './sound.ts'

export interface Take {
  /** Where on the tape it is, in seconds. */
  start: number
  long: number
  /** So many times as fast and as loud as it was recorded. */
  speed: number
  loud: number
  /** So many decibels more of what's bright in it. */
  bright: number
}

export function createTakes(random: Random): (recording: Recording) => Take {
  const left = new Map<Recording, number[]>()
  const last = new Map<Recording, number>()
  const between = (low: number, high: number) => low + random() * (high - low)

  function next(recording: Recording) {
    const order = left.get(recording) ?? []
    if (!order.length) {
      order.push(...shuffled(cuts[recording].length, random))
      if (order.at(-1) === last.get(recording)) order.reverse()
      left.set(recording, order)
    }
    const one = order.pop()!
    last.set(recording, one)
    return cuts[recording][one]
  }
  return recording => {
    const [start, long] = next(recording)
    return {
      start,
      long,
      speed: between(0.92, 1.08),
      loud: between(0.78, 1.22),
      bright: between(-3, 2)
    }
  }
}
function shuffled(length: number, random: Random) {
  const order = Array.from({ length }, (_, i) => i)
  for (let i = length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const other = order[j]
    order[j] = order[i]
    order[i] = other
  }
  return order
}
