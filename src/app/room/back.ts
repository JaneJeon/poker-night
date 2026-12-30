import { useEffect, useEffectEvent } from 'react'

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
