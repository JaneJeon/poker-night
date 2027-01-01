// The picture of the family's own case. The chip face and card back come from the table. The case carries its own metalwork.

/** Every drawing that lies exactly over this one has the same. */
export const BOX = {
  viewBox: '0 0 390 300',
  preserveAspectRatio: 'xMidYMax slice'
}

interface Row {
  x: number
  chip: string
  blocks: string
  /** The line between two chips is darker on black ones. */
  line: number
  seed: number
}
const ROWS: Row[] = [
  { x: 11, chip: '#222328', blocks: '#ebe8dc', line: 0.6, seed: 3 },
  { x: 58, chip: '#27448f', blocks: '#ebe8dc', line: 0.3, seed: 8 },
  { x: 105, chip: '#38894f', blocks: '#ebe8dc', line: 0.3, seed: 5 },
  { x: 242, chip: '#ad2330', blocks: '#ebe8dc', line: 0.3, seed: 4 },
  { x: 289, chip: '#ebe8dc', blocks: '#25347c', line: 0.3, seed: 9 },
  { x: 336, chip: '#ebe8dc', blocks: '#25347c', line: 0.3, seed: 2 }
]
const CHIPS = 40
const THICK = 4.1
const WIDE = 43
const HALF = WIDE / 2
const BOW = WIDE * 0.13 // how far the near edge of a chip hangs down
const TOP = 24

/** The blocks on the rims, for each chip from the back to the front, each turned a little differently. */
function rims(x: number, seed: number) {
  let turn = seed * 9
  let dice = seed * 7919 + 17
  return Array.from({ length: CHIPS }, (_, i) => {
    dice = (dice * 16807) % 2147483647
    turn = dice % 10 < 3 ? turn + (dice % 9) - 4 : (dice % 61) - 30
    if (turn > 30) turn -= 60
    else if (turn < -30) turn += 60
    const y = TOP + i * THICK
    return [-60, 0, 60]
      .map(block => [
        Math.max(-88, turn + block - 8.5),
        Math.min(88, turn + block + 8.5)
      ])
      .filter(([from, to]) => to > from)
      .map(([from, to]) => {
        const left = (x + HALF + HALF * Math.sin(radians(from))).toFixed(1)
        const right = (x + HALF + HALF * Math.sin(radians(to))).toFixed(1)
        const a = y - BOW * Math.cos(radians(from))
        const b = y - BOW * Math.cos(radians(to))
        return `M${left} ${a.toFixed(1)}L${right} ${b.toFixed(1)}v${THICK}L${left} ${(a + THICK).toFixed(1)}z`
      })
      .join('')
  })
}
const radians = (degrees: number) => (degrees * Math.PI) / 180

function row({ x, chip, blocks, line, seed }: Row) {
  const marks = rims(x, seed)
  const height = (i: number) => +(TOP + i * THICK).toFixed(1)
  const chips = (from: number, to: number) => {
    const long = +((to - from) * THICK).toFixed(1)
    const outline = `M${x} ${height(from)}a${HALF} ${BOW} 0 0 1 ${WIDE} 0v${long}a${HALF} ${BOW} 0 0 1 ${-WIDE} 0z`
    const lines = Array.from(
      { length: to - from },
      (_, i) => `M${x} ${height(from + i)}a${HALF} ${BOW} 0 0 1 ${WIDE} 0`
    )
    return `<path d="${outline}" fill="${chip}"/><path d="${marks.slice(from, to).join('')}" fill="${blocks}"/><path d="${lines.join('')}" fill="none" stroke="#000" stroke-opacity="${line}" stroke-width=".8"/><path d="${outline}" fill="url(#round)"/>`
  }
  const face = (i: number) =>
    `<use href="#chip" x="-50" y="-50" width="100" height="100" style="--c:${chip};--n:${blocks}" transform="translate(${x + HALF} ${height(i)}) scale(${WIDE / 100} ${(BOW / 50).toFixed(3)})"/>`
  // One chip is a thin line to touch, so its place reaches over the next few.
  const touch = `<rect x="${x}" y="${height(CHIPS - 5)}" width="${WIDE}" height="${5 * THICK + BOW}" fill="transparent"/>`
  return `<g>${chips(0, CHIPS - 1)}<g class="next-face">${face(CHIPS - 1)}</g><g data-item="chip">${chips(CHIPS - 1, CHIPS)}${face(CHIPS)}${touch}</g></g>`
}

const DECK_ANGLE = 'translate(154 63) rotate(-3) scale(.97)'
const CARD_BACK = `<rect width="80" height="112.6" rx="4.4" fill="#fff"/><g clip-path="url(#corner)"><svg width="80" height="112" viewBox="0 0 100 140"><use href="#back"/></svg></g>`
const DECK = `<g>
  <clipPath id="corner"><rect width="80" height="112" rx="4.4"/></clipPath>
  <g transform="${DECK_ANGLE}"><rect width="80" height="121" rx="4.4" y="1" fill="#c9c8c1"/><path d="M1 117h78M1 119.4h78" stroke="#8f8e88" stroke-width=".5"/></g>
  <g class="next-face" transform="${DECK_ANGLE}"><g transform="translate(0 2.4)">${CARD_BACK}</g></g>
  <g data-item="card"><g transform="${DECK_ANGLE}">${CARD_BACK}</g></g>
</g>`

/** A round metal bar: a dark edge, a grey body, a bright band and a thin glint. */
const tube = (path: string, width: number) =>
  [
    { colour: '#656b72', part: 1, off: 0 },
    { colour: '#b3b9bf', part: 0.86, off: 0 },
    { colour: '#f7f9fa', part: 0.5, off: -0.1 },
    { colour: '#8e959c', part: 0.16, off: 0.2 },
    { colour: '#fff', part: 0.14, off: -0.22 }
  ]
    .map(({ colour, part, off }) => {
      const x = (width * off * 0.6).toFixed(1)
      const y = (width * off).toFixed(1)
      return `<path d="${path}" stroke="${colour}" stroke-width="${(width * part).toFixed(1)}" transform="translate(${x} ${y})"/>`
    })
    .join('')
const rivet = (x: number, y: number) =>
  `<circle cx="${x}" cy="${y}" r="3.9" fill="url(#rivet)"/>`
const CHROME = 'fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"'

const loop = (x: number) =>
  `M${x - 8} 246L${x - 13} 283q-1 7 6 7h14q7 0 6-7L${x + 8} 246`
const latch = (x: number) =>
  `<g fill="none">${tube(loop(x), 3.4)}</g><g transform="translate(${x})" ${CHROME}><path d="M-27 215h54l-3 25h-48z"/><path d="M-11 221h22v27q0 4-4 4h-14q-4 0-4-4z"/><path d="M-11 239h22"/></g>${rivet(x - 19, 227)}${rivet(x + 19, 227)}`
const LATCHES = [66, 324]

const HANDLE =
  'M148 222L143 270Q141 291 160 290Q195 282 230 290Q249 291 247 270L242 222'
const mount = (x: number) =>
  `<g transform="translate(${x})" ${CHROME}><rect x="-14.5" y="222" width="7.5" height="29" rx="3"/><rect x="7" y="222" width="7.5" height="29" rx="3"/><path d="M-31 212h62l-4 14q-1 4-5 4h-44q-4 0-5-4z"/></g>${rivet(x - 22, 220.5)}${rivet(x + 22, 220.5)}`

const CORNER = `<path d="M0 206H21l6 49H0z" ${CHROME}/>${rivet(13, 230)}`
const FRONT = `<rect y="206" width="390" height="50" fill="url(#alu)"/><rect y="220" width="390" height="20" fill="url(#bead)"/>${CORNER}<g transform="translate(390) scale(-1 1)">${CORNER}</g>`

const SHADOWS = `<filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="3.2"/></filter><g filter="url(#soft)" fill="none" stroke="#0b0c10" stroke-opacity=".34"><path d="M0 256H390" stroke-width="7"/><path d="${HANDLE}" stroke-width="11" transform="translate(4 8)"/><path d="${LATCHES.map(loop).join('')}" stroke-width="4" transform="translate(3 5)"/><ellipse rx="19" ry="26" transform="translate(287 311) rotate(-16)" fill="#0b0c10" fill-opacity=".34"/></g>`

// The chip that hangs from the handle on a string.
const STRING =
  'fill="none" stroke-linecap="round" stroke="#f6f5ee" stroke-width="2"'
const OVER_THE_HANDLE =
  'M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6'
const STRING_BEHIND = `<path d="M270.4 286.6C265 275 253 265 239 267" ${STRING}/>`
const TAG = `<g style="--c:#ebe8dc;--n:#25347c;--e:.16"><g transform="translate(285.4 305.6) rotate(-16) scale(.72 1)" fill="#b9b6a8"><circle r="26"/></g><use href="#chip" x="-26" y="-26" width="52" height="52" transform="translate(284 305) rotate(-16) scale(.72 1) rotate(20)"/></g><ellipse cx="270.4" cy="286.6" rx="1.9" ry="2.3" fill="#6d6e66"/><path d="${OVER_THE_HANDLE}" fill="none" stroke="#0003" stroke-width="2.2" transform="translate(.6 1.2)"/><path d="${OVER_THE_HANDLE}" ${STRING}/>`

const METAL = `<defs>
<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fdfefe"/><stop offset=".2" stop-color="#c6cbd0"/><stop offset=".42" stop-color="#f1f3f4"/><stop offset=".58" stop-color="#a3aab0"/><stop offset=".8" stop-color="#dde0e3"/><stop offset="1" stop-color="#868d94"/></linearGradient>
<radialGradient id="rivet" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b4bac0"/><stop offset="1" stop-color="#5f656c"/></radialGradient>
<linearGradient id="alu" x2="0" y2="1"><stop stop-color="#f7f8f9"/><stop offset=".14" stop-color="#bfc3c7"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".3" stop-color="#b9bdc2"/><stop offset=".36" stop-color="#d9dcdf"/><stop offset=".74" stop-color="#cdd1d4"/><stop offset=".8" stop-color="#a5aab0"/><stop offset=".88" stop-color="#eef0f1"/><stop offset="1" stop-color="#8b9096"/></linearGradient>
<pattern id="bead" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#fff"/><circle cx="1.9" cy="2" r=".8" fill="#8d9298" fill-opacity=".5"/></pattern>
</defs>`

export const CASE = [
  METAL,
  ...ROWS.map(row),
  DECK,
  SHADOWS,
  FRONT,
  ...LATCHES.map(latch),
  STRING_BEHIND,
  `<g fill="none" stroke-linejoin="round">${tube(HANDLE, 12.5)}</g>`,
  mount(147),
  mount(243),
  TAG
].join('')
