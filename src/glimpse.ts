// A glimpse records an unsaid gesture at one hand and decision. It is renewed while the gesture remains true.
import type { Glimpse, When } from './wire.ts'

export const AGAIN = 450
export const LEASE = 1500
export const holdingKey = (who: string) => `held:${who}`
export const lookingKey = (who: string) => `lifts:${who}`
export const keyOf = (who: string, g: Glimpse) =>
  'held' in g ? holdingKey(who) : lookingKey(who)

interface NewsMoment {
  news?: { n: number } | null
}
export const newsMoment = (table: NewsMoment) => table.news?.n ?? 0
export const atCurrentNews = (table: NewsMoment, at: unknown) =>
  at === newsMoment(table)
export const missedNews = (was: NewsMoment, now: NewsMoment) =>
  newsMoment(now) > newsMoment(was) + 1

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
