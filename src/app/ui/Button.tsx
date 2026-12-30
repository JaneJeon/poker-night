import { useTransition, type ReactNode } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import './button.css'

export interface ButtonProps {
  /** What it does. If that takes a while it returns a promise, and the button stays down until that's kept. */
  onPress: () => void | Promise<void>
  onPressStart?: () => void
  /** A block, or a plain line of text on a sheet of paper. */
  look: 'goes on' | 'dark' | 'light' | 'plain'
  isDisabled?: boolean
  /** For a button that shows more below itself: whether that's there now. */
  isExpanded?: boolean
  children: ReactNode
}

/** Something to press with a word on it. It goes down the moment it's touched and stays down until what it does can be seen. */
export function Button({
  onPress,
  onPressStart,
  look,
  isDisabled,
  isExpanded,
  children
}: ButtonProps) {
  const [isPending, start] = useTransition()
  return (
    <AriaButton
      className="button"
      data-look={look}
      isDisabled={isDisabled}
      isPending={isPending}
      aria-expanded={isExpanded}
      onPressStart={onPressStart}
      onPress={() => start(async () => await onPress())}
    >
      {children}
    </AriaButton>
  )
}
