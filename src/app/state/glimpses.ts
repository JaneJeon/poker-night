// A glimpse is a tell, not an act. It can be lost and must never outlive the hand that made it.
import type { StoreApi } from 'zustand/vanilla'
import { NONE, type Chips } from '../../engine.ts'
import type { Glimpse } from '../../wire.ts'
import {
  AGAIN,
  LEASE,
  holdingKey,
  lookingKey,
  keyOf,
  moment,
  isCurrent,
  isEmpty,
  newsMoment,
  atCurrentNews,
  missedNews
} from '../../glimpse.ts'
import {
  columnKey,
  epochChanged,
  liftedFrom,
  stackEpoch,
  stackSource,
  unsaidChips
} from '../things/stack-places.ts'
import { lowerPeek, peekCards } from './peek.ts'
import { personOf, seatOf, type Said } from '../things/said.ts'
import { cardsIn, chipsIn, count, KINDS } from '../things/thing.ts'
import type { TableState } from './state.ts'
import type { Talk } from '../talk/talk.ts'

/** The other player shows a number of chips of each colour, not their exact stacks. Lift that many chips, from the top of the last stack first. */
export function liftedChips(s: TableState) {
  const ids: string[] = []
  for (const p of s.table?.players ?? []) {
    if (p.id === s.table?.me || !p.on) continue
    const glimpse = s.glimpses.get(holdingKey(p.id))
    if (!glimpse || !('held' in glimpse) || !isCurrent(s.table, glimpse))
      continue
    if (stackEpoch(s.table) !== null) {
      const take = liftedFrom(s.table!, p.id, glimpse)
      if (take)
        for (const [key, n] of Object.entries(take))
          ids.push(
            ...chipsIn(s.things, `stacks:${p.id}`)
              .filter(c => columnKey(c.kind, c.spot) === key)
              .sort((a, b) => b.spot - a.spot)
              .slice(0, n)
              .map(c => c.id)
          )
      continue
    }
    KINDS.forEach((kind, i) => {
      ids.push(
        ...chipsIn(s.things, `stacks:${p.id}`, kind)
          .sort((a, b) => b.spot - a.spot)
          .slice(0, glimpse.held[i])
          .map(c => c.id)
      )
    })
  }
  return ids
}

/** A look contains only where somebody bent their cards, never a face. */
export function lookedAtCards(s: TableState) {
  const ids: string[] = []
  for (const p of s.table?.players ?? []) {
    if (p.id === s.table?.me || !p.on) continue
    const glimpse = s.glimpses.get(lookingKey(p.id))
    if (!glimpse || !('lifts' in glimpse) || !isCurrent(s.table, glimpse))
      continue
    const seat = seatOf(s.table!, p.id)
    if (
      !seat?.ready ||
      seat.folded ||
      s.table?.hand?.over ||
      s.table?.hand?.faceUp
    )
      continue
    ids.push(
      ...cardsIn(s.things, `hidden:${p.id}`)
        .filter(card => !card.up && glimpse.lifts.includes(card.spot))
        .map(card => card.id)
    )
  }
  return ids
}

/** Gestures only move pictures. The authoritative table stays untouched. */
export function gestures(store: StoreApi<TableState>) {
  let newest: Said | null = null
  const timers = new Map<string, ReturnType<typeof setTimeout>>()

  function forget(key: string) {
    clearTimeout(timers.get(key))
    timers.delete(key)
    if (!store.getState().glimpses.has(key)) return
    const glimpses = new Map(store.getState().glimpses)
    glimpses.delete(key)
    store.setState({ glimpses })
  }
  function clear() {
    for (const key of timers.keys()) forget(key)
  }

  function glimpse(who: string, g: Glimpse) {
    if (
      !newest ||
      who === newest.me ||
      !personOf(newest, who)?.on ||
      !isCurrent(newest, g)
    )
      return
    const key = keyOf(who, g)
    if (
      'held' in g &&
      stackEpoch(newest) !== null &&
      !atCurrentNews(newest, g.atNews)
    )
      return
    if (isEmpty(g)) return forget(key)
    if (
      'held' in g &&
      stackEpoch(newest) !== null &&
      !liftedFrom(newest, who, g)
    )
      return forget(key)
    const glimpses = new Map(store.getState().glimpses)
    const previous = glimpses.get(key)
    if (JSON.stringify(previous) !== JSON.stringify(g)) {
      glimpses.set(key, g)
      store.setState({ glimpses })
    }
    clearTimeout(timers.get(key))
    timers.set(
      key,
      setTimeout(() => forget(key), LEASE)
    )
  }

  function hear(said: Said) {
    const old = newest
    newest = said
    if (store.getState().latestNews !== newsMoment(said))
      store.setState({ latestNews: newsMoment(said) })
    const hasMovedOn =
      old?.me !== said.me ||
      old?.hand?.no !== said.hand?.no ||
      old?.hand?.n !== said.hand?.n ||
      old?.hand?.street !== said.hand?.street ||
      !!said.hand?.over ||
      !!said.hand?.faceUp ||
      !!seatOf(said, said.me)?.folded
    if (hasMovedOn) lowerPeek(store)
    // Pacing may still be showing the last decision. Its gestures are already over.
    if (
      !old ||
      old.me !== said.me ||
      old.v !== said.v ||
      epochChanged(old, said)
    )
      return clear()
    for (const p of old.players) {
      const next = personOf(said, p.id)
      if (!next?.on || p.on !== next.on) {
        forget(holdingKey(p.id))
        forget(lookingKey(p.id))
      } else {
        const held = store.getState().glimpses.get(holdingKey(p.id))
        if (held && 'held' in held) {
          const invalid =
            stackEpoch(said) !== null
              ? missedNews(old, said) || !liftedFrom(said, p.id, held)
              : p.has.some((n, i) => next.has[i] !== n)
          if (invalid) forget(holdingKey(p.id))
        }
      }
    }
  }

  /** Keep showing what the owner has actually lifted and not yet said. */
  function publish(talk: Talk) {
    const previous = new Map<string, Glimpse>()
    function show(again = false) {
      const s = store.getState()
      const t = s.table
      if (
        !t?.me ||
        !newest ||
        t.v !== newest.v ||
        epochChanged(t, newest) ||
        document.hidden
      )
        return
      const stackingWhileHeld = s.hand?.grip.is === 'won' && s.hand.moved
      const chips = s.said && !stackingWhileHeld ? [] : unsaidChips(s.things)
      let held: Chips = count(chips)
      const source = stackSource(t, chips, held, !!stackingWhileHeld)
      if (stackEpoch(t) !== null && source === null) held = NONE
      const lifts = !s.said && s.peek > 0 ? peekCards(s).map(c => c.spot) : []
      for (const glimpse of [
        {
          ...moment(t),
          held,
          ...(source ? { source } : {}),
          atNews: newsMoment(t)
        },
        { ...moment(t), lifts }
      ]) {
        if ('held' in glimpse && !atCurrentNews(newest, glimpse.atNews))
          continue
        const key = keyOf(t.me, glimpse)
        const last = previous.get(key)
        const changed = JSON.stringify(last) !== JSON.stringify(glimpse)
        const empty = isEmpty(glimpse)
        if ((changed && (!empty || !!last)) || (again && !empty)) {
          if (empty) previous.delete(key)
          else previous.set(key, glimpse)
          talk.show(glimpse)
        }
      }
    }
    const stop = store.subscribe(() => show())
    const heartbeat = setInterval(() => show(true), AGAIN)
    return () => {
      stop()
      clearInterval(heartbeat)
    }
  }
  return { hear, glimpse, clear, publish }
}
