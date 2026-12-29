// Watches whole hands frame by frame and checks that the things on the table behave like things.
//   node test/physics.mjs URL SIZE [HANDS]        e.g.  http://localhost:3000/t/dev/practice 1520x942
// Every chip and card is somewhere. It never vanishes, never shows up out of nowhere, never jumps, never leaves the
// screen. A number is never ahead of the chips it counts. And nothing can be pressed while something is still moving.
import { createRequire } from 'module'
const { webkit, devices } = createRequire('/opt/npm-tools/')('playwright')
const [url, size = '1520x942', hands = '1', out = ''] = process.argv.slice(2), [w0, h0] = size.split('x').map(Number)
const b = await webkit.launch(), c = await b.newContext({ ...(w0 < 600 ? devices['iPhone 13'] : { deviceScaleFactor: 1 }), viewport: { width: w0, height: h0 }, locale: 'en-US' }), p = await c.newPage()
p.on('pageerror', e => console.log('ERROR', String(e)))
await p.addInitScript(() => {
  const film = (window.film = []), t0 = performance.now()
  window.marks = []
  const see = e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  const where = e => { const r = e.closest('.put,.stock,.pend,.need0,.pot .heap,#air,.ante,.sheet'); if (!r) return ''; const o = e.closest('.rival,.me'); return (r.id || r.classList[0]) + (o ? ':' + (o.dataset.k ?? '') : '') }
  let last = 0
  const shot = now => {
    requestAnimationFrame(shot)
    if (now - last < 30 || !document.querySelector('.me')) return
    last = now
    const chips = [], cards = []
    for (const e of document.querySelectorAll('g.c')) { const at = where(e); if (e.closest('.keys,dialog') || !at || !see(e)) continue; const r = e.firstElementChild.getBoundingClientRect(); chips.push([e.dataset.c, r.x + r.width / 2, r.y + r.height / 2, r.width, at]) }
    // Every side of every card that can be seen, and where: B its back, F its face.
    for (const e of document.querySelectorAll('.cards li:not(.gap),#air .card')) { const id = e.closest('.rival,.me')?.dataset.k ?? 'air', k = e.dataset.k ?? 'air'; for (const f of e.matches('li') ? e.querySelectorAll(':scope>.card:not(.edge,.old)') : [e]) { if (!see(f)) continue; const r = f.getBoundingClientRect(); cards.push([`${f.matches('.back') ? 'B' : 'F'} ${k}`, r.x + r.width / 2, r.y + r.height / 2, r.width, id]) } }
    const nums = [...document.querySelectorAll('.own .n,.purse .n')].map(e => [e.closest('.rival,.me').dataset.k, +e.textContent])
    const keys = [...document.querySelectorAll('.bar:not(.wait) .keys button:enabled')].map(e => e.dataset.do)
    film.push({ t: Math.round(now - t0), chips, cards, nums, keys, deck: (r => r && [r.x, r.y])(document.querySelector('.deck')?.getBoundingClientRect()) })
  }
  requestAnimationFrame(shot)
  addEventListener('click', e => { const d = e.target.closest?.('[data-do]'); if (d) window.marks.push([Math.round(performance.now() - t0), d.dataset.do]) }, true)
})
const has = q => p.locator(q).count(), w = ms => p.waitForTimeout(ms), tap = async q => { try { await p.locator(q).first().click({ timeout: 1500 }) } catch {} }
await p.goto(url); await p.waitForSelector('.me'); await w(1200)
let played = 0, bets = 0
for (const t0 = Date.now(); Date.now() - t0 < 200e3 * +hands; ) {
  await w(200)
  if (await has('.keys [data-do=pot]:enabled') && !globalThis.over) { globalThis.over = 1; if (++played >= +hands) { await w(700); await tap('.keys [data-do=pot]'); await w(4200); break } } else if (!(await has('.keys [data-do=pot]'))) globalThis.over = 0
  for (const k of ['swap', 'ante', 'deal', 'show', 'pot', 'choose']) if (await has(`.keys [data-do=${k}]:enabled`)) { await w(500); await tap(`.keys [data-do=${k}]`) }
  if ((await has('.fan [data-do=mark]')) === 4) { await w(500); await tap('.fan li:nth-child(1) [data-do=mark]'); await w(500); await tap('.fan li:nth-child(2) [data-do=mark]'); }
  if (await has('.keys :is([data-do=call],[data-do=check]):enabled')) {
    await w(500)
    if (bets++ % 3 === 0) { await tap('.slot[data-arg=w]'); await w(330); await tap('.slot[data-arg=w]'); await w(500) }
    await tap('.keys .go')
  }
}
await w(1500)
const film = await p.evaluate(() => window.film), marks = await p.evaluate(() => window.marks)
if (out) await Bun?.write?.(out, JSON.stringify({ film, marks }))
await b.close()

// ---------------------------------------------------------------- what doesn't behave like a thing
const bad = {}, say = (rule, t, what) => { (bad[rule] ??= []).push([t, what]) }
const VAL = { k: 50, r: 10, w: 1 }, D = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2])
const held = new Map()
for (let i = 1; i < film.length; i++) {
  const a = film[i - 1], z = film[i], dt = z.t - a.t
  if (dt > 120) continue // the machine was busy; nothing can be said about this moment
  // Follow each chip from frame to frame: the nearest one of its colour that isn't taken yet.
  for (const k of ['k', 'r', 'w']) {
    const from = a.chips.filter(c => c[0] === k), to = z.chips.filter(c => c[0] === k), pairs = []
    const near = Math.max(80, 5 * dt), taken = new Set(), got = new Set()
    // ones that didn't move first
    to.forEach((c, j) => { const n = from.findIndex((f, m) => !taken.has(m) && D(f, c) < 1.5); if (n >= 0) { taken.add(n); got.add(j) } })
    to.forEach((c, j) => { if (got.has(j)) return; from.forEach((f, m) => { if (!taken.has(m) && D(f, c) < near) pairs.push([D(f, c), m, j]) }) })
    pairs.sort((x, y) => x[0] - y[0]); for (const [, m, j] of pairs) if (!taken.has(m) && !got.has(j)) { taken.add(m); got.add(j) }
    const gone = from.filter((_, m) => !taken.has(m)), came = to.filter((_, j) => !got.has(j)), g = l => Object.entries(l.reduce((o, c) => ({ ...o, [c[4]]: (o[c[4]] ?? 0) + 1 }), {})).map(([w, n]) => `${n}${k} ${w}`).join(' ')
    const changing = marks.some(m => m[1] === 'swap' && z.t - m[0] > 0 && z.t - m[0] < 1200) // one kind becomes another
    if (changing) continue
    if (gone.length) say('vanished', z.t, g(gone)); if (came.length) say('came from nowhere', z.t, g(came))
  }
  // A card comes out of the deck, back first. Its face is only ever seen where its back was a moment ago.
  if (a.deck && z.deck) for (const c of z.cards) {
    const [side, id] = c[0].split(' '); if (id === 'air' || a.cards.some(d => d[0] === c[0] && d[4] === c[4])) continue
    const other = a.cards.some(d => d[4] === c[4] && D(d, c) < 110 && (d[0].split(' ')[1] === id || (c[4] !== 'me' && d[0][0] === 'B'))), out = side === 'B' && Math.hypot(c[1] - a.deck[0], c[2] - a.deck[1]) < 330
    if (!other && !out) say(side === 'F' ? 'a face before its card' : 'a card from nowhere', z.t, `${c[0]} ${c[4]}`)
  }
  for (const c of [...z.chips, ...z.cards.filter(c => c[3] > 1)]) { const s = c[3] / 2; if (c[1] < s * 0.2 || c[1] > w0 - s * 0.2 || c[2] < 0 || c[2] > h0) say('off the screen', z.t, `${c[0]} ${c[4]} at ${c[1] | 0},${c[2] | 0}`) }
  // The number beside someone's chips against the chips that are really there.
  for (const [id, n] of z.nums) { const real = z.chips.filter(c => c[4] === `stock:${id}`).reduce((s, c) => s + VAL[c[0]], 0), was = held.get(id); if (real !== n) { if (!was) held.set(id, { t: z.t, n, real }) } else if (was) { if (z.t - was.t > 130 && !marks.some(m => m[1] === 'swap' && was.t - m[0] > 0 && was.t - m[0] < 1200)) say('number and chips disagree', was.t, `${id} says ${was.n}, has ${was.real}, for ${z.t - was.t} ms`); held.delete(id) } }
  const move = z.chips.filter(c => c[4] === 'air').length || z.cards.some(c => c[4] === 'air') || z.cards.filter(c => a.cards.some(d => d[0] === c[0] && d[4] === c[4] && Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]) > 4)).length
  const own = marks.some(m => /^(add|take|fill|mark|choose|push)$/.test(m[1]) && z.t - m[0] > -40 && z.t - m[0] < 700), alone = !/^(ante|choose|show)( |$)/.test(z.keys.join(' '))
  if (move && z.keys.length && !own && alone) say('can be pressed while things move', z.t, z.keys.join(' '))
}
const near = t => { const m = marks.filter(m => m[0] <= t + 60).at(-1); return m ? `${m[1]}+${t - m[0]}` : 'start' }
console.log(`${size}: ${film.length} frames, ${(film.at(-1).t / 1000) | 0} s`)
for (const [rule, l] of Object.entries(bad)) {
  // join what belongs together
  const runs = []; for (const [t, what] of l) { const r = runs.at(-1); if (r && t - r.to < 250) { r.to = t; r.n++; if (r.w.length < 4 && !r.w.includes(what)) r.w.push(what) } else runs.push({ from: t, to: t, n: 1, w: [what] }) }
  console.log(`\n${rule}: ${runs.length} times`); for (const r of runs.slice(0, 40)) console.log(`  ${r.from}${r.to > r.from ? '-' + r.to : ''} (${near(r.from)})  ${r.w.join(' | ')}`)
}
if (!Object.keys(bad).length) console.log('everything behaves')
