import type { TableButton } from '../signs/buttons.ts'
import { Buttons } from './Buttons.tsx'
import { useLayout } from './context.ts'
import './choices.css'

interface ButtonBarProps {
  buttons: TableButton[]
  /** Nothing can be pressed now. */
  isWaiting: boolean
  /** They say what letting go would do, and aren't there to be pressed. */
  isPreview?: boolean
}
/** Your edge of the table, where everything you could say has its place. */
export function ButtonBar({ buttons, isWaiting, isPreview }: ButtonBarProps) {
  const { x, y, width, height } = useLayout().buttons
  return (
    <div
      className="buttons"
      data-preview={!!isPreview}
      style={{ left: x, top: y, width, height, fontSize: height * 0.36 }}
    >
      <Buttons buttons={buttons} isWaiting={isWaiting} />
    </div>
  )
}
