export const CardBack = () => (
  <svg viewBox="0 0 100 140" aria-hidden="true">
    <use href="#back" />
  </svg>
)

/** The back, from photographs of Bee's diamond back No. 67: ropes crossing at a slant. Between two crossings a rope has three white
 * blocks with hairlines between them, and every crossing is one clean white diamond. */
export const BackSymbol = () => (
  <>
    <pattern
      id="weave"
      width="6.25"
      height="8.75"
      x="1.4"
      y="2.6"
      patternUnits="userSpaceOnUse"
    >
      <path fill="#13316f" d="M0 0h6.25v8.75H0z" />
      <path fill="#fff" d={ROPES} />
    </pattern>
    <symbol id="back" viewBox="0 0 100 140">
      <path fill="url(#weave)" d="M0 0h100v140H0z" />
    </symbol>
  </>
)

const HALF = 0.19 // half the width of a rope, where one from crossing to crossing is 1
const HAIR = 0.022
const BLOCK = (1 - 2 * HALF) / 3
const ROPES = ropes()

/** A box in the slanted grid of the ropes, from u0 to u1 along one and from v0 to v1 along the other. */
function box(u0: number, u1: number, v0: number, v1: number) {
  const corners = [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1]
  ]
  const points = corners.map(([u, v]) => {
    const x = (u + v) * 3.125
    const y = (u - v) * 4.375
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  })
  return `M${points.join('L')}z`
}

function ropes() {
  let path = ''
  const inner = HALF - HAIR
  const side = HALF - 0.012
  for (let u = -1; u < 3; u++)
    for (let v = -2; v < 2; v++) {
      path += box(u - inner, u + inner, v - inner, v + inner)
      for (let k = 0; k < 3; k++) {
        const from = HALF + k * BLOCK + HAIR
        const to = HALF + (k + 1) * BLOCK - HAIR
        path += box(u + from, u + to, v - side, v + side)
        path += box(u - side, u + side, v + from, v + to)
      }
    }
  return path
}
