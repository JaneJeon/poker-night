import type { ReactNode } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import { useAct, type Act } from './act.ts'
import './button.css'

export interface ButtonProps {
  onPress: Act
  onPressStart?: () => void
  onPressChange?: (pressed: boolean) => void
  look: 'goes on' | 'dark' | 'light'
  isDisabled?: boolean
  /** The keyboard's own "go" presses it too, from a field in the same form. */
  isSubmit?: boolean
  shortcut?: 'Space' | 'F' | 'A'
  children: ReactNode
}

/** A block with a word on it. It goes down the moment it's touched and stays down until what it does can be seen. */
export function Button({
  onPress,
  onPressStart,
  onPressChange,
  look,
  isDisabled,
  isSubmit,
  shortcut,
  children
}: ButtonProps) {
  const act = useAct(onPress)
  return (
    <AriaButton
      className="button"
      data-look={look}
      type={isSubmit ? 'submit' : 'button'}
      isDisabled={isDisabled && !act.isPending}
      preventFocusOnPress // the space bar does the main thing, not the last one you touched
      onPressStart={onPressStart}
      onPressChange={onPressChange}
      {...act}
    >
      {shortcut ? (
        <>
          <span className="button-label">{children}</span>
          <kbd className="button-shortcut" aria-hidden="true">
            {shortcut}
          </kbd>
        </>
      ) : (
        children
      )}
    </AriaButton>
  )
}
