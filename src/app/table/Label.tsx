import { linesOf, textWidth } from '../layout/text.ts'
import type { Box } from '../layout/layout.ts'

/** Words in the box beside the thing they label. They begin on its left edge unless something else is said, and get smaller
 * before they'd be cut off. */
export function Label({
  box,
  plain,
  align,
  wraps,
  children
}: {
  box: Box
  plain: string
  align?: 'center' | 'end'
  /** A word that's too long goes on in a second line, and stays as big as the others. */
  wraps?: boolean
  children: React.ReactNode
}) {
  const { x, y, width, height } = box
  const single = Math.min(height * 0.78, width / textWidth(plain))
  const two =
    wraps &&
    single < height / 2 &&
    linesOf(plain, width, height / 2).length === 2
  return (
    <div
      className={wraps ? 'label wraps' : 'label'}
      style={{
        left: x,
        top: y,
        width,
        height,
        fontSize: two ? height / 2 : single,
        lineHeight: two ? 1 : `${height}px`,
        whiteSpace: two ? 'normal' : 'pre',
        justifyContent: align
      }}
    >
      {children}
    </div>
  )
}
