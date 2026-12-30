// The face of a chip, measured off real ones: six blocks at the rim that narrow a little inwards; in every gap an engraved die, one square
// with a second groove along its outer and right-hand side; and twelve dashes filling a sunken ring. It's matte plastic, so there is no
// shine and no drawn outline. --c is its colour, --n the colour of its blocks, --e how dark the engraving is.
const SIXTHS = [0, 60, 120, 180, 240, 300]
const DICE = [6, 2, 3, 1, 5, 4]
const DOTS: Record<number, number[][]> = {
  1: [[0, 0]],
  2: [
    [-1, -1],
    [1, 1]
  ],
  3: [
    [-1, -1],
    [0, 0],
    [1, 1]
  ],
  4: [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1]
  ],
  5: [
    [-1, -1],
    [1, -1],
    [0, 0],
    [-1, 1],
    [1, 1]
  ],
  6: [
    [-1, -1.05],
    [1, -1.05],
    [-1, 0],
    [1, 0],
    [-1, 1.05],
    [1, 1.05]
  ]
}
const APART = 3.1

const Die = ({ dots, turn }: { dots: number; turn: number }) => (
  <g transform={`rotate(${turn}) translate(0 -40.4)`}>
    <g fill="none" strokeWidth="1">
      <path
        d="M-5.6-5.6H5.6V5.6H-5.6zM-3.8-7.7H5M7.7-5V3.8"
        stroke="#000"
        style={{ strokeOpacity: 'var(--e, .3)' }}
      />
      <path
        d="M-4.7 4.7V-4.7H4.7"
        stroke="#fff"
        strokeOpacity=".12"
        strokeWidth=".7"
      />
    </g>
    {DOTS[dots].map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x * APART} cy={y * APART} r="1.22" />
    ))}
  </g>
)

export const ChipSymbol = () => (
  <symbol id="chip" viewBox="-50 -50 100 100">
    <clipPath id="disc">
      <circle r="49.6" />
    </clipPath>
    <circle r="49.6" fill="var(--c)" />
    <g fill="var(--n)">
      <g clipPath="url(#disc)">
        {SIXTHS.map(turn => (
          <path
            key={turn}
            transform={`rotate(${turn})`}
            d="M-7.9-51 -7.2-40.2q.1 1.3 1.4 1.3H5.8q1.3 0 1.4-1.3L7.9-51z"
          />
        ))}
      </g>
      {DICE.map((dots, i) => (
        <Die key={dots} dots={dots} turn={SIXTHS[i] + 30} />
      ))}
    </g>
    <g fill="none">
      <circle r="31.9" stroke="#000" strokeOpacity=".1" strokeWidth="3" />
      <circle
        r="31.9"
        stroke="var(--n)"
        strokeWidth="2.4"
        strokeDasharray="9.1 7.603"
        strokeDashoffset="4.55"
      />
      <circle r="49.5" stroke="#000" strokeOpacity=".2" strokeWidth=".5" />
    </g>
  </symbol>
)
