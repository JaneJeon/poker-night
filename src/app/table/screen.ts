import { useEffect, useState } from 'react'
import type { Screen } from '../layout/layout.ts'

const read = (): Screen => ({ width: innerWidth, height: innerHeight })

/** How big the page is right now. */
export function useScreen(): Screen {
  const [screen, setScreen] = useState(read)
  useEffect(() => {
    const change = () => setScreen(read())
    addEventListener('resize', change)
    return () => removeEventListener('resize', change)
  }, [])
  return screen
}
