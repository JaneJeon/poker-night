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
  const parts = wraps ? plain.split(' ') : [plain]
  return (
    <div
      className={wraps ? 'label wraps' : 'label'}
      style={{
        left: x,
        top: y,
        width,
        height,
        fontSize: Math.min(
          height * 0.78,
          width / Math.max(...parts.map(textWidth))
        ),
        justifyContent: align
      }}
    >
      {children}
    </div>
  )
}

/** Conservative width in ems for the two writing systems. */
export function textWidth(plain: string) {
  return [...plain].reduce((sum, letter) => {
    if (/\p{Script=Hangul}/u.test(letter)) return sum + 1
    if (/[A-Z0-9]/.test(letter)) return sum + 0.68
    return sum + (letter === ' ' ? 0.34 : 0.58)
  }, 0)
}
