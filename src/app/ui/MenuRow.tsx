import type { ReactNode, Ref } from 'react'
import { Button } from 'react-aria-components/Button'
import { useAct, type Act } from './act.ts'
import './menu-row.css'

/** A row says an action or opens another page on the same sheet. */
export function MenuRow({
  onPress,
  costs,
  opensPage,
  ref,
  about,
  children
}: {
  onPress: Act
  costs?: boolean
  opensPage?: boolean
  ref?: Ref<HTMLButtonElement>
  /** Whom or what it's about, at the other end of the row. */
  about?: string
  children: ReactNode
}) {
  return (
    <Button
      className="menu-row"
      ref={ref}
      data-opens={opensPage || undefined}
      data-costs={costs || undefined}
      {...useAct(onPress)}
    >
      {children}
      {about && <small>{about}</small>}
    </Button>
  )
}
