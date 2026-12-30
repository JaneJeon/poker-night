import type { ReactNode } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import { useAct, type Act } from './act.ts'
import './button.css'

export interface ButtonProps {
  onPress: Act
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
  const act = useAct(onPress)
  return (
    <AriaButton
      className="button"
      data-look={look}
      isDisabled={isDisabled}
      onPressStart={onPressStart}
      {...act}
    >
      {children}
    </AriaButton>
  )
}
