import { NONE, plus, worth, type Chips } from '../../engine.ts'
import { betsOf, wonBy, type Said } from '../things/said.ts'
import { step, type Step } from './step.ts'

/** A place is freed in two acts: make change with the other people, then put away the remaining chips. */
export function freePlace(was: Said, now: Said): Step[] | null {
  const departed = was.players.filter(
    p => !now.players.some(q => q.id === p.id)
  )
  const person = departed[0]
  if (
    departed.length !== 1 ||
    was.players.length !== now.players.length + 1 ||
    was.news?.n !== now.news?.n ||
    now.players.some(
      p => was.players.find(q => q.id === p.id)?.chips !== p.chips
    )
  )
    return null

  const before = was.hand
  const after = now.hand
  if (
    after &&
    (before?.no !== after.no ||
      before.n !== after.n ||
      before.street !== after.street ||
      !sameBets(was, now) ||
      now.players.some(p => !sameChips(wonBy(was, p.id), wonBy(now, p.id))))
  )
    return null
  if (!after && before && !before.over) return null

  // These are the very chips that went into the case, after making change. Nobody's worth changes in the exchange.
  const putAway = plus(held(was), held(now), -1)
  if (putAway.some(n => n < 0) || worth(putAway) !== person.chips) return null
  const out: Step[] = []
  let last = was
  if (before && !after) {
    last = { ...was, hand: null }
    out.push(step('tidy', last, 100))
  }
  if (!sameChips(person.has, putAway)) {
    const players = last.players.map(p =>
      p.id === person.id
        ? { ...p, has: putAway }
        : now.players.find(q => q.id === p.id)!
    )
    out.push(step('exchange', { ...last, players, hand: after }, 200))
  }
  out.push(step('free', now, 0))
  return out
}

const sameChips = (a: Chips, b: Chips) => a.every((n, i) => n === b[i])
const held = (table: Said) =>
  table.players.reduce((all, p) => plus(all, p.has), table.hand?.pot ?? NONE)

/** The heap can make change, but this must never move a paid bet. */
function sameBets(was: Said, now: Said) {
  const after = betsOf(now)
  return [...betsOf(was)].every(
    ([place, chips]) =>
      place === 'heap' || sameChips(chips, after.get(place) ?? NONE)
  )
}
