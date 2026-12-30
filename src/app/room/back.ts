import { useEffect, useEffectEvent } from 'react'

/** What history says while something lies over the page. */
interface Covered {
  covered?: boolean
}
export const isCovered = () => !!(history.state as Covered | null)?.covered

/** While something lies over the page, the browser's way back puts that away and goes nowhere. */
export function useBackCloses(isOpen: boolean, close: () => void) {
  const onBack = useEffectEvent(() => {
    if (!isCovered()) close()
  })
  useEffect(() => {
    if (!isOpen) return
    // Reload or Forward can restore the menu's entry while the menu is closed.
    if (!isCovered())
      history.pushState({ ...(history.state as object), covered: true }, '')
    addEventListener('popstate', onBack)
    return () => {
      removeEventListener('popstate', onBack)
      if (isCovered()) history.back()
    }
  }, [isOpen])
}
