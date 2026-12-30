import { Button as AriaButton } from 'react-aria-components/Button'
import type { ButtonProps } from './Button.tsx'
import { useAct } from './act.ts'
import './text-button.css'

/** An underlined word to press, for what matters less than the blocks beside it. */
export function TextButton({
  onPress,
  children
}: Pick<ButtonProps, 'onPress' | 'children'>) {
  return (
    <AriaButton className="text-button" {...useAct(onPress)}>
      {children}
    </AriaButton>
  )
}
