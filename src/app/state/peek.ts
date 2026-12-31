// The hidden cards are only bent at their near edges. They never move into a public place.
import type { StoreApi } from 'zustand/vanilla'
import { cardsIn } from '../things/thing.ts'
import { seatOf } from '../things/said.ts'
import type { PlayedTable } from './play.ts'
import type { PhysicalContact, TableState } from './state.ts'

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

function edgeContact(s: TableState, settles: boolean): PhysicalContact | null {
  const ids = peekCards(s).map(c => c.id)
  return ids.length
    ? { kind: settles ? 'card settle' : 'card bend', ids }
    : null
}

/** Each drag makes a contact only when a real bend starts. Pointer frames in between are silent. */
export function bendPeek(
  store: StoreApi<TableState>,
  peek: number,
  hand: NonNullable<TableState['hand']>
) {
  const s = store.getState()
  if (hand.grip.is !== 'peek') return
  const bent = Math.abs(peek - hand.grip.from) >= 0.08
  const starts = bent && !hand.grip.bent
  store.setState({
    hand: { ...hand, grip: { ...hand.grip, bent: hand.grip.bent || bent } },
    peek,
    ...(starts && { contact: edgeContact(s, false) })
  })
}

/** A tap toggles the edges; a carried and released edge makes its own return contact. */
export function finishPeek(store: StoreApi<TableState>, peek: number) {
  const s = store.getState()
  const grip = s.hand?.grip.is === 'peek' ? s.hand.grip : null
  const from = grip?.from ?? s.peek
  const settles = !peek && (from > 0 || !!grip?.bent)
  const lifts = peek > from && !grip?.bent
  store.setState({
    hand: null,
    peek: peekCards(s).length ? peek : 0,
    ...((settles || lifts) && { contact: edgeContact(s, settles) })
  })
}

/** The owner stops looking, or the cards can no longer be looked at. */
export function lowerPeek(store: StoreApi<TableState>) {
  const { peek, hand } = store.getState()
  if (peek || hand?.grip.is === 'peek')
    store.setState({ peek: 0, hand: hand?.grip.is === 'peek' ? null : hand })
}
