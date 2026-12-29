// At a table one thing happens at a time: someone acts, everyone sees it, and only then comes the next. The server says how things
// are now. This says what happened on the way there, one step after the other.
import { packed } from '../../stack-layout.ts'
import { stackEpoch } from '../things/stack-places.ts'
import type { Act } from '../things/moves.ts'
import { between, type Said } from '../things/said.ts'
import { freePlace } from './free-place.ts'
import { newHand } from './new-hand.ts'
import { acted, cardComes, theEnd } from './same-hand.ts'
import { step, type Step } from './step.ts'

export type { Step }

export function steps(was: Said | null, now: Said): Step[] {
  const rest = (act: Act = 'say'): Step => ({
    act,
    ...(act === 'exchange' ? { explicitExchange: true } : {}),
    table: now,
    quiet: false,
    read: 0
  })
  if (!was || was.me !== now.me) return [rest('look')]
  const freed = freePlace(was, now)
  if (freed) return [...freed, rest()]
  const a = was.hand
  const b = now.hand
  if (a?.no !== b?.no)
    return b && !b.street && b.seats.every(s => !s.ready && !s.folded)
      ? [...newHand(was, now), rest()]
      : [rest('look')]
  if (!a || !b || same(was, now)) {
    const collected = stack(was, now)
    const from = collected?.table ?? was
    const act = aside(from, now)
    const out = collected ? [collected] : []
    // When the keeper changes between hands, the deck travels before the next dealer can speak.
    if (
      between(now) &&
      from.dealer &&
      now.dealer &&
      from.dealer !== now.dealer &&
      act !== 'look'
    ) {
      if (act !== 'say')
        out.push({
          ...rest(act),
          table: { ...now, dealer: from.dealer },
          quiet: true
        })
      return [...out, step('deck', now, 0), rest()]
    }
    return [...out, rest(act)]
  }
  // More than one thing at once: something was missed, and what was missed isn't played back.
  if (b.n > a.n + 1 || b.street > a.street + 1) return [rest('look')]

  const out: Step[] = []
  let last = was
  const add = (l: Step[]) => {
    out.push(...l)
    last = l.at(-1)?.table ?? last
  }
  add(chose(was, now))
  if (b.n > a.n) add(acted(last, b.did!))
  if (b.street > a.street) add(cardComes(last, now))
  if (b.over) add(theEnd(last, now))
  else if (b.faceUp && !a.faceUp) add([step('turn', now, 900)])
  return [...out, rest()]
}

/** A transfer from a won heap may collect and lend or exchange in one request.
 * Show the heap going into its owner's stacks before another person's chips change. */
function stack(was: Said, now: Said): Step | null {
  const hand = was.hand
  const before = hand?.over
  const after = now.hand?.over?.stacked
  if (!before || !after?.some(id => !before.stacked?.includes(id))) return null
  return step(
    'stack',
    {
      ...was,
      hand: { ...hand, over: { ...before, stacked: after } },
      players: was.players.map(p =>
        stackEpoch(was) !== null &&
        after.includes(p.id) &&
        !before.stacked?.includes(p.id)
          ? { ...p, columns: packed(p.has) }
          : p
      )
    },
    0
  )
}

/** Nobody decided anything. */
function same(was: Said, now: Said) {
  const [a, b] = [was.hand!, now.hand!]
  return (
    a.n === b.n &&
    a.street === b.street &&
    a.due === b.due &&
    !!a.over === !!b.over &&
    a.seats.every((s, i) => s.ready === b.seats[i].ready) &&
    a.seats.every((s, i) => s.folded === b.seats[i].folded)
  )
}
/** Chips changed hands beside the game, or somebody came or went. */
function aside(was: Said, now: Said): Act {
  const more = (now.news?.n ?? 0) - (was.news?.n ?? 0)
  const chips = (t: Said) =>
    t.players.map(p => [p.id, ...p.has].join()).join(' ')
  if (chips(was) === chips(now)) return 'say'
  if (now.players.length < was.players.length) return 'free'
  if (more !== 1) return 'look'
  const k = now.news!.k
  if (k === 'swap') return 'exchange'
  if (k === 'lend') return 'lend'
  if (k === 'sat') return 'sit'
  return 'look'
}
/** Who has just shown two cards, or was folded because they had gone before choosing. */
function chose(was: Said, now: Said): Step[] {
  const [a, b] = [was.hand!, now.hand!]
  const did = (k: 'ready' | 'folded') =>
    b.seats.some((s, i) => s[k] && !a.seats[i][k])
  const act = did('ready') ? 'show' : !a.street && did('folded') ? 'fold' : null
  if (!act) return []
  // Everybody chooses at the same time, so nobody waits for this.
  const table = { ...was, hand: { ...a, seats: b.seats } }
  return [{ ...step(act, table, 0), quiet: !!now.hand?.over }]
}
