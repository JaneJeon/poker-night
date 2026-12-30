import type { ReactNode } from 'react'
import { Button } from 'react-aria-components/Button'
import { useAct, type Act } from './act.ts'
import './menu-row.css'

/** One thing to do in a menu. Every one of them looks the same, and one that costs you something is red. */
export function MenuRow({
  onPress,
  costs,
  about,
  children
}: {
  onPress: Act
  costs?: boolean
  /** Whom or what it's about, at the other end of the row. */
  about?: string
  children: ReactNode
}) {
  return (
    <Button
      className="menu-row"
      data-costs={costs || undefined}
      {...useAct(onPress)}
    >
      {children}
      {about && <small>{about}</small>}
    </Button>
  )
}
