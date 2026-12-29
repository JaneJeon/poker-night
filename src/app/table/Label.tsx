import type { Box } from '../layout/layout.ts'

export function Label({
  box,
  plain,
  center,
  children
}: {
  box: Box
  plain?: string
  center?: number
  children: React.ReactNode
}) {
  const { x, y, width, height } = box
  const fontSize = Math.min(
    height * 0.78,
    plain ? (width - 4) / textWidth(plain) : Infinity
  )
  const labelWidth =
    center != null && plain
      ? Math.min(width, textWidth(plain) * fontSize)
      : width
  const left =
    center != null
      ? Math.max(x, Math.min(x + width - labelWidth, center - labelWidth / 2))
      : x
  return (
    <div
      className="label"
      style={{
        left,
        top: y,
        width: labelWidth,
        height,
        fontSize,
        justifyContent: center != null ? 'center' : undefined
      }}
    >
      {children}
    </div>
  )
}

/** Conservative width in ems for the two writing systems. This leaves room for the edge of a lit name. */
function textWidth(plain: string) {
  return (
    [...plain].reduce(
      (sum, c) =>
        sum +
        (/\p{Script=Hangul}/u.test(c)
          ? 1
          : /[A-Z0-9]/.test(c)
            ? 0.68
            : c === ' '
              ? 0.34
              : 0.58),
      0
    ) + 0.6
  )
}
