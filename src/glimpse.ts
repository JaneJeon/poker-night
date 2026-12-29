// A glimpse records an unsaid gesture at one hand and decision. It is renewed while the gesture remains true.
import type { Glimpse, When } from './wire.ts'

export const AGAIN = 450
export const LEASE = 1500
export const holdingKey = (who: string) => `held:${who}`
export const lookingKey = (who: string) => `lifts:${who}`
export const keyOf = (who: string, g: Glimpse) =>
  'held' in g ? holdingKey(who) : lookingKey(who)

interface TableMoment {
  v: number
  hand: When | null
}
export const moment = (said: TableMoment) => ({
  no: said.hand?.no ?? 0,
  n: said.hand?.n ?? 0,
  v: said.v
})

export function isCurrent(said: TableMoment | null, g: Glimpse) {
  const now = said && moment(said)
  return (
    !!now &&
    now.no === g.no &&
    now.n === g.n &&
    (g.v === undefined || g.v === now.v)
  )
}

export const isEmpty = (g: Glimpse) =>
  'held' in g ? g.held.every(n => n === 0) : !g.lifts.length
