// The chip face, measured off the family's own chips and photos of the same type: six blocks at the rim that
// narrow a little inwards; in every gap an engraved die, one square with a second groove along its outer and
// right-hand side; and twelve dashes filling a sunken ring. Matte plastic, so no shine and no drawn outline.
const at = 3.1,
  spots: Record<number, number[][]> = {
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
const die = (n: number, i: number) =>
  `<g transform="rotate(${i * 60 + 30}) translate(0 -40.4)"><g fill="none" stroke-width="1"><path d="M-5.6-5.6H5.6V5.6H-5.6zM-3.8-7.7H5M7.7-5V3.8" stroke="#000" style="stroke-opacity:var(--e,.3)"/><path d="M-4.7 4.7V-4.7H4.7" stroke="#fff" stroke-opacity=".12" stroke-width=".7"/></g>${spots[n].map(([x, y]) => `<circle cx="${(x * at).toFixed(1)}" cy="${(y * at).toFixed(1)}" r="1.22"/>`).join('')}</g>`
const six = (f: (i: number) => string) => [0, 1, 2, 3, 4, 5].map(f).join('')
// The back, from photographs of Bee's diamond back No. 67: ropes crossing at a slant. Between two crossings a rope
// has three white blocks with hairlines between them, and every crossing is one clean white diamond.
function rope() {
  const half = 0.19,
    hair = 0.022,
    long = (1 - 2 * half) / 3
  const box = (u0: number, u1: number, v0: number, v1: number) =>
    'M' +
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1]
    ]
      .map(
        ([u, v]) =>
          `${((u + v) * 3.125).toFixed(2)} ${((u - v) * 4.375).toFixed(2)}`
      )
      .join('L') +
    'z'
  let d = ''
  for (let i = -1; i < 3; i++)
    for (let j = -2; j < 2; j++) {
      d += box(
        i - half + hair,
        i + half - hair,
        j - half + hair,
        j + half - hair
      )
      for (let k = 0; k < 3; k++) {
        const a = half + k * long + hair,
          b = half + (k + 1) * long - hair,
          w = half - 0.012
        d += box(i + a, i + b, j - w, j + w) + box(i - w, i + w, j + a, j + b)
      }
    }
  return d
}
export const ART = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="s0" viewBox="0 0 540 540"><path d="M204 525c26-52 45-105 48-161c3-21-9-21-11-7c-37 140-230 102-224-29c6-106 111-129 166-94c22 13 21 5 9-8c-82-91-32-209 78-211c119 7 150 133 77 207c-9 9-29 37 1 17c74-52 177 4 175 85c-4 149-186 160-225 36c-4-14-15-21-12 2c6 43 17 107 49 163z"/></symbol>
<symbol id="s1" viewBox="0 0 540 540"><path d="M163 14c63-5 96 50 103 93c4 6 6 5 7-1c4-55 53-100 98-94c75 1 120 84 107 154c-15 85-61 137-96 190c-40 55-93 134-110 172c0 0-54-82-124-178c-47-65-84-135-88-195c-4-69 24-131 103-141z"/></symbol>
<symbol id="s2" viewBox="0 0 540 540"><path d="M72 272c88-86 146-180 202-271c49 100 119 187 194 271c-81 84-143 173-194 267c-56-96-115-184-202-267z"/></symbol>
<symbol id="s3" viewBox="0 0 540 540"><path d="M251 372c0-18-14-18-14-5c-1 66-57 99-98 91c-63-12-83-74-82-111c2-113 116-197 219-342c75 131 199 234 207 335c10 135-161 185-185 28c-2-11-15-16-14 0c4 43-1 61 47 167l-127 0c28-50 45-111 47-163z"/></symbol>
<symbol id="s4" viewBox="0 0 540 540"><path d="M270 12C330 106 490 226 490 324C490 384 446 414 390 414C350 414 321 396 308 372C304 365 296 365 296 373C296 432 322 488 362 526H178C218 488 244 432 244 373C244 365 236 365 232 372C219 396 190 414 150 414C94 414 50 384 50 324C50 226 210 106 270 12z"/></symbol>
<symbol id="s5" viewBox="0 0 540 540"><path d="M270 22C337 22 388 70 388 134C388 176 368 208 338 232C330 239 335 247 345 243C358 238 374 235 390 235C455 235 505 283 505 345C505 408 455 456 390 456C345 456 310 434 292 398C288 390 282 391 283 400C288 452 312 496 350 526H190C228 496 252 452 257 400C258 391 252 390 248 398C230 434 195 456 150 456C85 456 35 408 35 345C35 283 85 235 150 235C166 235 182 238 195 243C205 247 210 239 202 232C172 208 152 176 152 134C152 70 203 22 270 22z"/></symbol>
<symbol id="s6" viewBox="0 0 540 540"><path d="M270 24C334 122 392 196 460 270C392 344 334 418 270 516C206 418 148 344 80 270C148 196 206 122 270 24z"/></symbol>
<symbol id="chip" viewBox="-50 -50 100 100"><clipPath id="disc"><circle r="49.6"/></clipPath><circle r="49.6" fill="var(--c)"/><g fill="var(--n)"><g clip-path="url(#disc)">${six(i => `<path transform="rotate(${i * 60})" d="M-7.9-51 -7.2-40.2q.1 1.3 1.4 1.3H5.8q1.3 0 1.4-1.3L7.9-51z"/>`)}</g>${[6, 2, 3, 1, 5, 4].map(die).join('')}</g><g fill="none"><circle r="31.9" stroke="#000" stroke-opacity=".1" stroke-width="3"/><circle r="31.9" stroke="var(--n)" stroke-width="2.4" stroke-dasharray="9.1 7.603" stroke-dashoffset="4.55"/><circle r="49.5" stroke="#000" stroke-opacity=".2" stroke-width=".5"/></g></symbol>
<linearGradient id="round" x2="1" y2="0"><stop stop-opacity=".22"/><stop offset=".25" stop-opacity=".13"/><stop offset=".6" stop-opacity=".13"/><stop offset="1" stop-opacity=".32"/></linearGradient>
<radialGradient id="shade"><stop stop-opacity=".5"/><stop offset=".7" stop-opacity=".36"/><stop offset="1" stop-opacity="0"/></radialGradient>
<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fdfefe"/><stop offset=".2" stop-color="#c6cbd0"/><stop offset=".42" stop-color="#f1f3f4"/><stop offset=".58" stop-color="#a3aab0"/><stop offset=".8" stop-color="#dde0e3"/><stop offset="1" stop-color="#868d94"/></linearGradient>
<radialGradient id="rivet" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b4bac0"/><stop offset="1" stop-color="#5f656c"/></radialGradient>
<linearGradient id="alu" x2="0" y2="1"><stop stop-color="#f7f8f9"/><stop offset=".14" stop-color="#bfc3c7"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".3" stop-color="#b9bdc2"/><stop offset=".36" stop-color="#d9dcdf"/><stop offset=".74" stop-color="#cdd1d4"/><stop offset=".8" stop-color="#a5aab0"/><stop offset=".88" stop-color="#eef0f1"/><stop offset="1" stop-color="#8b9096"/></linearGradient>
<pattern id="engrave" width="3.8" height="5.32" patternUnits="userSpaceOnUse" x="50" y="50"><path d="M0 0 3.8 5.32M3.8 0 0 5.32" stroke="#fff" stroke-width=".6"/></pattern>
<pattern id="weave" width="6.25" height="8.75" x="1.4" y="2.6" patternUnits="userSpaceOnUse"><path fill="#13316f" d="M0 0h6.25v8.75H0z"/><path fill="#fff" d="${rope()}"/></pattern><clipPath id="down"><path d="M70 0Q35 55 0 101V140H100V0z"/></clipPath><filter id="haze" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.7"/></filter><symbol id="ace" viewBox="0 0 100 140"><clipPath id="acep"><path d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></clipPath><g stroke="currentColor" stroke-miterlimit="9"><path stroke-width="6.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke="#fff" stroke-width="3.4" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path stroke-width="1" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><g clip-path="url(#acep)"><path fill="url(#engrave)" stroke="#fff" stroke-width="12.6" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/><path fill="none" stroke-width="11.2" d="M50 39C58.5 51 74 63 74 79C74 87 68.5 91 63 91C58.5 91 55 88.5 53 85C53 91 55.5 96.5 59.5 101H40.5C44.5 96.5 47 91 47 85C45 88.5 41.5 91 37 91C31.5 91 26 87 26 79C26 63 41.5 51 50 39z"/></g></g></symbol>
<symbol id="back" viewBox="0 0 100 140"><path fill="url(#weave)" d="M0 0h100v140H0z"/></symbol>
<pattern id="bead" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#fff"/><circle cx="1.9" cy="2" r=".8" fill="#8d9298" fill-opacity=".5"/></pattern></svg>`
