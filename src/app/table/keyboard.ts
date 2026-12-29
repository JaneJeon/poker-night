import { useEffect } from 'react'
import type { PlayedTable } from '../state/play.ts'
import { togglePeek } from '../state/peek.ts'
import { seatOf } from '../things/said.ts'
import { isCard } from '../things/thing.ts'
import { toggleCard } from '../touch/drop.ts'

/** The keyboard makes the same choices as the physical controls. It does not bypass a pending gesture or move. */
export function useTableKeyboard(
  table: PlayedTable,
  lost: boolean | undefined
) {
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      const target = event.target
      if (
        lost ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented
      )
        return
      if (
        target instanceof Element &&
        target.closest(
          'input,textarea,select,a,[contenteditable], [role="dialog"]'
        )
      )
        return
      if (target instanceof Element && target.closest('button:focus-visible'))
        return
      const state = table.store.getState()
      if (!state.table || state.quiet || state.said || state.hand) return
      const key = event.key.toLowerCase()
      if (key === 'p') {
        if (togglePeek(table)) event.preventDefault()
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
    window.addEventListener('keydown', keyDown, true)
    return () => window.removeEventListener('keydown', keyDown, true)
  }, [table, lost])
}
