/** In the order in which chips are counted everywhere. */
export const KINDS = ['black', 'red', 'white'] as const
type Kind = (typeof KINDS)[number]

const INK: Record<Kind, { chip: string; blocks: string }> = {
  black: { chip: '#222328', blocks: '#ebe8dc' },
  red: { chip: '#ad2330', blocks: '#ebe8dc' },
  white: { chip: '#ebe8dc', blocks: '#25347c' }
}

const THICK = 8.4
const EDGE = `M0 31v${THICK}a50 30 0 0 0 100 0v${-THICK}`
/** How the chip happens to be turned. */
const ANGLE = 38

/** One chip as it lies on the table, seen from where you sit. */
export function ChipPicture({ kind }: { kind: Kind }) {
  const ink = INK[kind]
  const face = {
    '--c': ink.chip,
    '--n': ink.blocks,
    '--e': kind === 'white' ? '.17' : '.3'
  } as React.CSSProperties
  return (
    <svg viewBox="0 0 100 70" aria-hidden="true">
      <path d={`${EDGE}a50 30 0 0 0 -100 0z`} fill={ink.chip} />
      <path d={BLOCKS} fill={ink.blocks} />
      <path d={`${EDGE}a50 30 0 0 1 -100 0z`} fill="url(#round)" />
      <g transform="translate(50 31) scale(1 .6)" style={face}>
        <use
          href="#chip"
          x="-50"
          y="-50"
          width="100"
          height="100"
          transform={`rotate(${90 - ANGLE})`}
        />
      </g>
    </svg>
  )
}

/** The blocks of the rim that show on the edge that faces you. */
const BLOCKS = [0, 60, 120]
  .map(i => {
    const around = [-8.6, 0, 8.6].map(d => ANGLE + i + d)
    const top = around.map(a => rim(a, 0))
    const bottom = around.map(a => rim(a, THICK)).reverse()
    return `M${[...top, ...bottom].join('L')}z`
  })
  .join('')

/** A point on the near edge of the chip, from 0 on the left to 180 on the right. */
function rim(degrees: number, down: number) {
  const a = (degrees * Math.PI) / 180
  const x = 50 - 49.6 * Math.cos(a)
  const y = 31 + down + 30 * Math.sin(a)
  return `${x.toFixed(1)} ${y.toFixed(1)}`
}
