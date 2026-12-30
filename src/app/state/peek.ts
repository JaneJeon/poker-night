// The hidden cards are only bent at their near edges. They never move into a public place.
import type { StoreApi } from 'zustand/vanilla'
import { cardsIn } from '../things/thing.ts'
import { seatOf } from '../things/said.ts'
import type { PlayedTable } from './play.ts'
import type { TableState } from './state.ts'

export function peekCards(s: TableState) {
  const { table } = s
  const me = table?.me
  if (!me || !table.hand || table.hand.over || table.hand.faceUp) return []
  const seat = seatOf(table, me)
  if (!seat?.ready || seat.folded) return []
  return cardsIn(s.things, `hidden:${me}`).filter(
    c => c.face !== null && !c.up && !s.trips.get(c.id)?.covered
  )
}

/** A tap, or the same action from the keyboard: lift all the near edges together. */
export function togglePeek(table: PlayedTable) {
  const s = table.store.getState()
  if (s.hand || !peekCards(s).length) return false
  finishPeek(table.store, s.peek ? 0 : 1)
  return true
}

/** A completed touch or key press, along with the contact of the cards it actually bent.
 * A pointer may change the shape many times before this one physical action is over. */
export function finishPeek(store: StoreApi<TableState>, peek: number) {
  const s = store.getState()
  const grip = s.hand?.grip.is === 'peek' ? s.hand.grip : null
  const cards = peekCards(s)
  const from = grip?.from ?? s.peek
  const contact =
    cards.length && (from !== peek || grip?.bent)
      ? {
          kind: peek > from ? ('card bend' as const) : ('card settle' as const),
          ids: cards.map(c => c.id)
        }
      : s.contact
  store.setState({ hand: null, peek: cards.length ? peek : 0, contact })
}

/** The owner stops looking, or the cards can no longer be looked at. */
export function lowerPeek(store: StoreApi<TableState>) {
  const { peek, hand } = store.getState()
  if (peek || hand?.grip.is === 'peek')
    store.setState({ peek: 0, hand: hand?.grip.is === 'peek' ? null : hand })
}
