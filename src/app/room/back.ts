import { useEffect, useEffectEvent, useRef, useState } from 'react'

/** What history says while something lies over the page. */
interface Covered {
  covered?: boolean
}
const isCovered = () => !!(history.state as Covered | null)?.covered

/** While something lies over the page, the browser's way back puts that away and goes nowhere. */
export function useBackCloses(isOpen: boolean, close: () => void) {
  const onBack = useEffectEvent(() => {
    if (!isCovered()) close()
  })
  useEffect(() => {
    if (!isOpen) return
    history.pushState({ ...(history.state as object), covered: true }, '')
    addEventListener('popstate', onBack)
    return () => {
      removeEventListener('popstate', onBack)
      if (isCovered()) history.back()
    }
  }, [isOpen])
}

/** Run an act once every open corner entry has been passed. Older builds could add several. */
export function afterCorner(closed: () => void) {
  if (!isCovered()) return closed()
  addEventListener('popstate', () => setTimeout(() => afterCorner(closed)), {
    once: true
  })
  history.back()
}

/** The corner follows the history entry. Back closes it, Forward opens it again. */
export function useSoloCornerHistory() {
  const [isOpen, setOpen] = useState(isCovered)
  const closing = useRef(false)

  useEffect(() => {
    const sync = () => setOpen(isCovered())
    addEventListener('popstate', sync)
    addEventListener('pageshow', sync)
    return () => {
      removeEventListener('popstate', sync)
      removeEventListener('pageshow', sync)
    }
  }, [])

  function changeOpen(next: boolean) {
    if (next === isCovered() || closing.current) return
    if (next) {
      history.pushState({ ...(history.state as object), covered: true }, '')
      setOpen(true)
    } else {
      // The popover may hear the same outside press twice. Traverse only once.
      closing.current = true
      afterCorner(() => {
        closing.current = false
      })
    }
  }
  return [isOpen, changeOpen] as const
}
