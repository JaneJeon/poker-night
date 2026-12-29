// Draws the whole deck on one page, large and at phone size, so it can be looked at. Run: node dev/deck.ts > deck.html
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { ART } from '../src/sprite.ts'
const read = (f: string) => readFileSync(new URL('../' + f, import.meta.url)),
  CSS = read('src/style.css').toString()
const src = read('src/client.ts').toString(),
  a = src.indexOf('  const FIG: Any'),
  b = src.indexOf('  // Chips seen from the side')
const js = stripTypeScriptTypes(
  `const R = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];\n${src.slice(a, b)}\nglobalThis.courts = 'art/courts.webp'; globalThis.face = face`
)
;(globalThis as any).matchMedia = () => ({ matches: process.env.BIG === '1' })
new Function(js)()
const face = (globalThis as any).face as (c: number) => string
const card = (c: number) =>
  `<span class="card ${(c & 3) === 1 || (c & 3) === 2 ? 'r' : 'k'}">${face(c)}</span>`
const back =
  '<span class="card back"><svg viewBox="0 0 100 140"><use href="#back"/></svg></span>'
const row = (w: number, cs: string[]) =>
  `<div style="--cw:${w}px;display:grid;grid-template-columns:repeat(${Math.floor(1300 / (w + 6))},${w}px);gap:6px;margin:10px">${cs.join('')}</div>`
const all = Array.from({ length: 52 }, (_, i) =>
  card(((i % 13) << 2) | (3 - Math.floor(i / 13)))
)
console.log(
  `<!doctype html><meta charset=utf-8><style>${CSS} body{overflow:auto;height:auto}</style>${ART}${row(93, all)}${row(50, [...all.slice(9, 26), back, back])}${row(66, [...all.slice(35, 45), back])}${row(150, [all[12], all[11], all[23], all[36], all[8], back])}`
)
