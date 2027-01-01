import { useEffect, useState } from 'react'
import type { Screen } from '../layout/layout.ts'

export const readScreen = (): Screen => ({
  width: innerWidth,
  height: innerHeight
})

/** How big the page is right now. */
export function useScreen(): Screen {
  const [screen, setScreen] = useState(readScreen)
  useEffect(() => {
    const change = () => setScreen(readScreen())
    addEventListener('resize', change)
    return () => removeEventListener('resize', change)
  }, [])
  return screen
}
