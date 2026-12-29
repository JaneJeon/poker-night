// The page is this shell, the styles (style.css), the drawings (sprite.ts) and the client function.
//
// Everything on screen is drawn from the family's own set, from photos of it: the plain
// off-white cotton they play on, the dice chips and the aluminium
// case with black velvet. The cards are a modern casino deck: tall thin corner figures, big pips, the
// traditional two-headed court cards, and a woven blue diamond back that runs to the edge. The cotton is the table. The case is the bottom of the
// screen, where your choices are, and the three buttons are the three chips seen edge-on: black folds,
// white stays in, red puts more in. Chips, cards and buttons are matte, because the real ones are.
import { readFileSync } from 'node:fs'
import { client } from './client'
import { ART } from './sprite'
export { ART }

const read = (f: string) => readFileSync(new URL(f, import.meta.url)), photo = (_: string, f: string) => `url(data:image/webp;base64,${read('../art/' + f).toString('base64')})`
const TAPE = read('../art/tape.mp3').toString('base64'), INTERACT = read('../lib/interact.min.js').toString().replace(/\n?\/\/# sourceMappingURL.*\n?$/, ''), CUTS = read('../art/cuts.json').toString()
export const CSS = '\n' + read('style.css').toString().replace(/url\(\.\.\/art\/(.*?)\)/g, photo)

export const PAGE = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>포커 한판</title><meta name="description" content="Poker night"><meta name="theme-color" content="#e4e3df"><meta property="og:image" content="https://OGHOST/art/DOOR.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:title" content="포커 한판 (Poker night)"><meta property="og:description" content="여기를 눌러 들어오세요. Tap to take your seat.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='-50 -50 100 100'%3E%3Ccircle r='49' fill='%23b3202a'/%3E%3Ccircle r='39' fill='none' stroke='%23eeece2' stroke-width='19' stroke-dasharray='17 23.84'/%3E%3C/svg%3E">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;700&display=swap"><link rel="preload" as="image" href="/art/ART.webp"><style>${CSS}</style></head>
<body>${ART}<div id="air" aria-hidden="true"></div><div id="app"></div><div id="edge" aria-hidden="true"></div><dialog id="box"></dialog><script type="text/plain" id="tape" data-cuts='${CUTS}'>${TAPE}</script><script>${INTERACT}</script><script>(${client})()</script></body></html>`
