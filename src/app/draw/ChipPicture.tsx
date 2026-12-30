import { memo } from 'react'
import type { Kind } from '../things/thing.ts'
import { CHIP_HEIGHT, RISE } from './chip-shape.ts'

export const INK: Record<Kind, { chip: string; blocks: string }> = {
  black: { chip: '#222328', blocks: '#ebe8dc' },
  red: { chip: '#ad2330', blocks: '#ebe8dc' },
  white: { chip: '#ebe8dc', blocks: '#25347c' }
}

/** A number from 0 to 1 that looks random and is always the same for the same chip. */
function chance(seed: number, which: number) {
  const x = Math.sin((seed + 1) * 12.9898 * which + which) * 43758.5453
  return x - Math.floor(x)
}
const EDGE = `M0 31v${RISE}a50 30 0 0 0 100 0v${-RISE}`

/** One chip as it lies on the table, seen from where you sit. `turn` picks how it happens to be turned. */
export const ChipPicture = memo(function ChipPicture({
  kind,
  turn,
  shadow
}: {
  kind: Kind
  turn: number
  shadow: boolean
}) {
  const ink = INK[kind]
  const angle = Math.floor(chance(turn, 1) * 60)
  const face = {
    '--c': ink.chip,
    '--n': ink.blocks,
    '--e': kind === 'white' ? '.17' : '.3'
  } as React.CSSProperties
  return (
    <svg viewBox={`0 0 100 ${CHIP_HEIGHT}`} aria-hidden="true">
      {shadow && <ellipse cx="53" cy="43" rx="57" ry="34" fill="url(#shade)" />}
      <path d={`${EDGE}a50 30 0 0 0 -100 0z`} fill={ink.chip} />
      <path d={blocks(angle, turn)} fill={ink.blocks} />
      <path d={`${EDGE}a50 30 0 0 1 -100 0z`} fill="url(#round)" />
      <path
        d="M2.4 48A50 30 0 0 0 97.6 48"
        fill="none"
        stroke="#000"
        strokeOpacity={kind === 'black' ? 0.99 : 0.74}
        strokeWidth="2.5"
      />
      <g transform="translate(50 31) scale(1 .6)" style={face}>
        <use
          href="#chip"
          x="-50"
          y="-50"
          width="100"
          height="100"
          transform={`rotate(${90 - angle})`}
        />
      </g>
    </svg>
  )
})

/** The blocks of the rim, as far as they show on the edge that faces you. */
function blocks(angle: number, turn: number) {
  let path = ''
  for (let i = 0; i < 4; i++) {
    const middle = angle + i * 60
    const from = Math.max(0, middle - 8.4 - chance(turn, 3 + i))
    const to = Math.min(180, middle + 8.4 + chance(turn, 7 + i))
    if (to <= from) continue
    const around = [from, (from + to) / 2, to]
    const top = around.map(a => rim(a, 0))
    const bottom = around.map(a => rim(a, RISE)).reverse()
    path += `M${[...top, ...bottom].join('L')}z`
  }
  return path
}
/** A point on the near edge of the chip, from 0 on the left to 180 on the right. */
function rim(degrees: number, down: number) {
  const a = (degrees * Math.PI) / 180
  const x = 50 - 49.6 * Math.cos(a)
  const y = 31 + down + 30 * Math.sin(a)
  return `${x.toFixed(1)} ${y.toFixed(1)}`
}
