import type { Ref } from 'react'
import { Button } from 'react-aria-components/Button'
import './icon-button.css'

/** Drawn with one pen in one square, so that each can stand where another stood. */
const ICONS = {
  menu: 'M4 6.5h16M4 12h16M4 17.5h16',
  close: 'M4.5 4.5l15 15M19.5 4.5l-15 15',
  back: 'M20 12H4M11 5l-7 7 7 7'
}

/** A sign everybody knows, to press. Its name is only for people who can't see it. */
export function IconButton({
  icon,
  name,
  onPress,
  slot,
  autoFocus,
  ref
}: {
  icon: keyof typeof ICONS
  name: string
  onPress?: () => void
  /** What it does in the React Aria part around it. */
  slot?: 'close'
  autoFocus?: boolean
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <Button
      ref={ref}
      className="icon-button"
      aria-label={name}
      slot={slot}
      autoFocus={autoFocus}
      onPress={onPress}
    >
      <svg viewBox="3 3 18 18" aria-hidden="true">
        <path d={ICONS[icon]} />
      </svg>
    </Button>
  )
}
