import { useEffect } from 'react'
import type { PlayedTable } from '../state/play.ts'
import { togglePeek } from '../state/peek.ts'
import { layOut, take, takeBack } from '../things/hand.ts'
import { offerAt } from '../things/offers.ts'
import { isYourTurn, seatOf } from '../things/said.ts'
import { chipsIn, isCard } from '../things/thing.ts'
import { toggleCard } from '../touch/drop.ts'

/** The keyboard makes the same choices as the physical controls. It does not bypass a pending gesture or move. */
export function useTableKeyboard(table: PlayedTable) {
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      const target = event.target
      if (
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return
      if (document.querySelector('.table-shade')) return
      if (
        target instanceof Element &&
        target.closest(
          'input,textarea,select,a,[contenteditable], [role="dialog"], [role="alertdialog"]'
        )
      )
        return
      // React Aria's focus ring can be visible before the browser's :focus-visible agrees.
      if (
        target instanceof Element &&
        target.closest('button:is(:focus-visible, [data-focus-visible])')
      )
        return
      const state = table.store.getState()
      if (!state.table || state.quiet || state.said || state.hand) return
      const key = event.key.toLowerCase()
      if (key === 'p') {
        if (togglePeek(table)) event.preventDefault()
        return
      }
      if (key === 'arrowup' || key === 'arrowdown') {
        if (moveWhite(table, key === 'arrowup')) event.preventDefault()
        return
      }
      const side =
        key === ' ' || key === 'enter'
          ? 'middle'
          : key === 'f'
            ? 'left'
            : key === 'a'
              ? 'right'
              : null
      if (side) {
        const button = document.querySelector<HTMLButtonElement>(
          `.cloth .buttons [data-side="${side}"] button`
        )
        if (
          !button ||
          button.disabled ||
          button.getAttribute('aria-disabled') === 'true'
        )
          return
        event.preventDefault()
        event.stopPropagation()
        button.click()
        return
      }
      const index = '1234'.indexOf(key)
      if (key.length !== 1 || index < 0) return
      const seat = seatOf(state.table, state.table.me)
      if (!seat || seat.ready || seat.folded || state.table.hand?.street !== 0)
        return
      const face = seat.down?.[index]
      if (face == null) return
      const card = state.things
        .filter(isCard)
        .find(
          c =>
            c.face === face &&
            (c.place === `hand:${state.table!.me}` || c.place === 'spots')
        )
      if (card && toggleCard(table, card.id)) event.preventDefault()
    }
    document.addEventListener('keydown', keyDown, true)
    return () => document.removeEventListener('keydown', keyDown, true)
  }, [table])
}

/** One white goes from the top of your last stack to the cloth, or comes back. */
function moveWhite(table: PlayedTable, out: boolean): boolean {
  const state = table.store.getState()
  const { things, table: said } = state
  const me = said?.me
  if (
    !me ||
    !said.options ||
    !isYourTurn(said) ||
    state.released ||
    chipsIn(things, 'fingers').length
  )
    return false
  if (!out) {
    const next = takeBack(things, me, 'white')
    if (next === things) return false
    table.move(next, 260, { pointed: null, why: null })
    return true
  }
  const top = chipsIn(things, `stacks:${me}`, 'white').sort(
    (a, b) => b.spot - a.spot
  )[0]
  if (!top) return false
  const held = take(things, [top])
  const offer = offerAt('cloth', said, held)
  if (offer.does === 'lay out')
    table.move(layOut(held), 240, { pointed: null, why: null })
  else if (offer.does === 'nothing')
    table.store.setState({ pointed: null, why: offer.why })
  return true
}
