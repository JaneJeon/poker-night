import { useTransition } from 'react'
import { Button as AriaButton } from 'react-aria-components/Button'
import type { ButtonProps } from './Button.tsx'
import './text-button.css'

/** An underlined word to press, for what matters less than the blocks beside it. */
export function TextButton({
  onPress,
  children
}: Pick<ButtonProps, 'onPress' | 'children'>) {
  const [isPending, start] = useTransition()
  return (
    <AriaButton
      className="text-button"
      isPending={isPending}
      onPress={() => start(async () => await onPress())}
    >
      {children}
    </AriaButton>
  )
}
