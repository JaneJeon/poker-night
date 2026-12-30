import { useTransition, type ReactNode } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import './button.css'

export interface ButtonProps {
  /** What it does. If that takes a while it returns a promise, and the button stays down until that's kept. */
  onPress: () => void | Promise<void>
  onPressStart?: () => void
  look: 'goes on' | 'dark' | 'light'
  isDisabled?: boolean
  children: ReactNode
}

/** A block with a word on it. It goes down the moment it's touched and stays down until what it does can be seen. */
export function Button({
  onPress,
  onPressStart,
  look,
  isDisabled,
  children
}: ButtonProps) {
  const [isPending, start] = useTransition()
  // Outside the transition, so that what it changes on the page is there at once.
  function press() {
    const done = onPress()
    if (done) start(() => done)
  }
  return (
    <AriaButton
      className="button"
      data-look={look}
      isDisabled={isDisabled}
      isPending={isPending}
      onPressStart={onPressStart}
      onPress={press}
    >
      {children}
    </AriaButton>
  )
}
