import type { Kind } from '../things/thing.ts'
import { ChipPicture } from './ChipPicture.tsx'
import { CHIP_HEIGHT, RISE } from './chip-shape.ts'

/** Chips that aren't here yet: the very ones, faint, with a dashed line round them. As wide as its box, and its lowest chip stands on the
 * lower edge. */
export function ChipOutline({ kind, n }: { kind: Kind; n: number }) {
  const higher = (n - 1) * RISE
  const top = 31 - higher
  const levels = Array.from({ length: n }, (_, level) => level)
  return (
    <svg
      className="outline"
      viewBox={`0 ${-higher} 100 ${CHIP_HEIGHT + higher}`}
      aria-hidden="true"
    >
      <g opacity=".26">
        {levels.map(level => (
          <svg
            key={level}
            y={-level * RISE}
            width="100"
            height={CHIP_HEIGHT}
            overflow="visible"
          >
            <ChipPicture kind={kind} turn={level} shadow={false} />
          </svg>
        ))}
      </g>
      <path
        d={`M0 ${top}a50 30 0 0 1 100 0v${RISE * n}a50 30 0 0 1-100 0zM0 ${top}a50 30 0 0 0 100 0`}
        fill="none"
        stroke={kind === 'red' ? '#a51d2a' : '#17181cc4'}
        strokeWidth="3"
        strokeDasharray="8 5.5"
      />
    </svg>
  )
}
