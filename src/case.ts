// The authored case from the original title, also used by the React entry.
const INK: Record<string, [string, string]> = {
  k: ['#222328', '#ebe8dc'],
  b: ['#27448f', '#ebe8dc'],
  g: ['#38894f', '#ebe8dc'],
  r: ['#ad2330', '#ebe8dc'],
  w: ['#ebe8dc', '#25347c']
}
function side(
  k: string,
  n: number,
  thick: number,
  wide: number,
  x: number,
  y: number,
  lying = false,
  seed = 7,
  touchable = false
) {
  const [c, b] = INK[k]
  const half = wide / 2
  const bow = lying ? 0 : wide * 0.13
  const blocks: string[] = []
  const cuts: string[] = []
  let turn = seed * 9
  let dice = seed * 7919 + 17
  for (let i = 0; i < n; i++) {
    let marks = ''
    dice = (dice * 16807) % 2147483647
    turn = dice % 10 < 3 ? turn + (dice % 9) - 4 : (dice % 61) - 30
    if (turn > 30) turn -= 60
    else if (turn < -30) turn += 60
    for (const a of [-60, 0, 60]) {
      const p = Math.max(-88, turn + a - 8.5)
      const q = Math.min(88, turn + a + 8.5)
      if (q <= p) continue
      const u = half + half * Math.sin((p * Math.PI) / 180)
      const v = half + half * Math.sin((q * Math.PI) / 180)
      const t = i * thick
      marks += lying
        ? `M${(x + t).toFixed(1)} ${(y + u).toFixed(1)}h${thick}V${(y + v).toFixed(1)}h${-thick}z`
        : `M${(x + u).toFixed(1)} ${(y + t - bow * Math.cos(p / 57.3)).toFixed(1)}L${(x + v).toFixed(1)} ${(y + t - bow * Math.cos(q / 57.3)).toFixed(1)}v${thick}L${(x + u).toFixed(1)} ${(y + t + thick - bow * Math.cos(p / 57.3)).toFixed(1)}z`
    }
    blocks.push(marks)
    cuts.push(
      lying
        ? `M${x + i * thick} ${y}v${wide}`
        : `M${x} ${(y + i * thick).toFixed(1)}a${half} ${bow} 0 0 1 ${wide} 0`
    )
  }
  const body = (from: number, to: number) => {
    const long = +((to - from) * thick).toFixed(1)
    const top = +(y + from * thick).toFixed(1)
    const box = lying
      ? `M${x} ${y}h${long}v${wide}h${-long}z`
      : `M${x} ${top}a${half} ${bow} 0 0 1 ${wide} 0v${long}a${half} ${bow} 0 0 1 ${-wide} 0z`
    return `<path d="${box}" fill="${c}"/><path d="${blocks.slice(from, to).join('')}" fill="${b}"/><path d="${cuts.slice(from, to).join('')}" fill="none" stroke="#000" stroke-opacity="${k === 'k' ? 0.6 : 0.3}" stroke-width=".8"/><path d="${box}" fill="url(#${lying ? 'along' : 'round'})"/>`
  }
  const face = (at: number) =>
    lying
      ? ''
      : `<use href="#chip" x="-50" y="-50" width="100" height="100" style="--c:${c};--n:${b}" transform="translate(${x + half} ${+(y + at * thick).toFixed(1)}) scale(${wide / 100} ${(bow / 50).toFixed(3)})"/>`
  if (!touchable) return body(0, n) + face(n)
  // The same edge and face of the front chip, in its own group so it can leave the row.
  return `<g data-case-row>${body(0, n - 1)}<g data-case-face>${face(n - 1)}</g><g data-case-item="chip">${body(n - 1, n)}${face(n)}<rect x="${x}" y="${y + (n - 5) * thick}" width="${wide}" height="${5 * thick + bow}" fill="transparent"/></g></g>`
}
// The front door is the family's own case, open: black, blue, green, the cards, red, white, white.
export function caseIllustration(touchable = false) {
  const deck = `<g transform="translate(154 63) rotate(-3) scale(.97)"><rect width="80" height="121" rx="4.4" y="1" fill="#c9c8c1"/><path d="M1 117h78M1 119.4h78" stroke="#8f8e88" stroke-width=".5"/><clipPath id="corner"><rect width="80" height="112" rx="4.4"/></clipPath><rect width="80" height="112.6" rx="4.4" fill="#fff"/><g clip-path="url(#corner)"><svg width="80" height="112" viewBox="0 0 100 140"><use href="#back"/></svg></g></g>`
  const rivet = (x: number, y: number) =>
    `<circle cx="${x}" cy="${y}" r="3.9" fill="url(#rivet)"/>`
  // round bar: dark edge, grey body, a bright band and a thin glint
  const tube = (d: string, w: number) =>
    (
      [
        ['#656b72', 1, 0],
        ['#b3b9bf', 0.86, 0],
        ['#f7f9fa', 0.5, -0.1],
        ['#8e959c', 0.16, 0.2],
        ['#fff', 0.14, -0.22]
      ] as const
    )
      .map(
        ([c, k, o]) =>
          `<path d="${d}" stroke="${c}" stroke-width="${(w * k).toFixed(1)}" transform="translate(${(w * o * 0.6).toFixed(1)} ${(w * o).toFixed(1)})"/>`
      )
      .join('')
  const loop = (x: number) =>
    `M${x - 8} 246L${x - 13} 283q-1 7 6 7h14q7 0 6-7L${x + 8} 246`
  const grip =
    'M148 222L143 270Q141 291 160 290Q195 282 230 290Q249 291 247 270L242 222'
  const latch = (x: number) =>
    `<g fill="none">${tube(loop(x), 3.4)}</g><g transform="translate(${x})" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"><path d="M-27 215h54l-3 25h-48z"/><path d="M-11 221h22v27q0 4-4 4h-14q-4 0-4-4z"/><path d="M-11 239h22"/></g>${rivet(x - 19, 227)}${rivet(x + 19, 227)}`
  const mount = (x: number) =>
    `<g transform="translate(${x})" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"><rect x="-14.5" y="222" width="7.5" height="29" rx="3"/><rect x="7" y="222" width="7.5" height="29" rx="3"/><path d="M-31 212h62l-4 14q-1 4-5 4h-44q-4 0-5-4z"/></g>${rivet(x - 22, 220.5)}${rivet(x + 22, 220.5)}`
  const cap = `<path d="M0 206H21l6 49H0z" fill="url(#chrome)" stroke="#7f868d" stroke-width=".6"/>${rivet(13, 230)}`
  const tie =
    'fill="none" stroke-linecap="round" stroke="#f6f5ee" stroke-width="2"'
  const row = (kind: string, x: number, seed: number) =>
    side(kind, 40, 4.1, 43, x, 24, false, seed, touchable)
  return `<svg class="open" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${caseHardware}<filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="3.2"/></filter>
    ${row('k', 11, 3)}${row('b', 58, 8)}${row('g', 105, 5)}${touchable ? `<g data-case-item="deck">${deck}</g>` : deck}${row('r', 242, 4)}${row('w', 289, 9)}${row('w', 336, 2)}
    <g filter="url(#soft)" fill="none" stroke="#0b0c10" stroke-opacity=".34"><path d="M0 256H390" stroke-width="7"/><path d="${grip}" stroke-width="11" transform="translate(4 8)"/><path d="${loop(66)}${loop(324)}" stroke-width="4" transform="translate(3 5)"/><ellipse rx="19" ry="26" transform="translate(287 311) rotate(-16)" fill="#0b0c10" fill-opacity=".34"/></g>
    <rect y="206" width="390" height="50" fill="url(#alu)"/><rect y="220" width="390" height="20" fill="url(#bead)"/>${cap}<g transform="translate(390) scale(-1 1)">${cap}</g>
    ${latch(66)}${latch(324)}<path d="M270.4 286.6C265 275 253 265 239 267" ${tie}/><g fill="none" stroke-linejoin="round">${tube(grip, 12.5)}</g>${mount(147)}${mount(243)}
    <g style="--c:#ebe8dc;--n:#25347c;--e:.16"><g transform="translate(285.4 305.6) rotate(-16) scale(.72 1)" fill="#b9b6a8"><circle r="26"/></g><use href="#chip" x="-26" y="-26" width="52" height="52" transform="translate(284 305) rotate(-16) scale(.72 1) rotate(20)"/></g><ellipse cx="270.4" cy="286.6" rx="1.9" ry="2.3" fill="#6d6e66"/>
    <path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" fill="none" stroke="#0003" stroke-width="2.2" transform="translate(.6 1.2)"/><path d="M239 267C233 269 236 277 246 279C258 281 264 283 270.4 286.6" ${tie}/></svg>`
}

const caseHardware = `<linearGradient id="chrome" x2="0" y2="1"><stop stop-color="#fdfefe"/><stop offset=".2" stop-color="#c6cbd0"/><stop offset=".42" stop-color="#f1f3f4"/><stop offset=".58" stop-color="#a3aab0"/><stop offset=".8" stop-color="#dde0e3"/><stop offset="1" stop-color="#868d94"/></linearGradient><radialGradient id="rivet" cx=".38" cy=".32" r=".75"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b4bac0"/><stop offset="1" stop-color="#5f656c"/></radialGradient><linearGradient id="alu" x2="0" y2="1"><stop stop-color="#f7f8f9"/><stop offset=".14" stop-color="#bfc3c7"/><stop offset=".22" stop-color="#eceef0"/><stop offset=".3" stop-color="#b9bdc2"/><stop offset=".36" stop-color="#d9dcdf"/><stop offset=".74" stop-color="#cdd1d4"/><stop offset=".8" stop-color="#a5aab0"/><stop offset=".88" stop-color="#eef0f1"/><stop offset="1" stop-color="#8b9096"/></linearGradient><pattern id="bead" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1" fill="#fff"/><circle cx="1.9" cy="2" r=".8" fill="#8d9298" fill-opacity=".5"/></pattern>`
