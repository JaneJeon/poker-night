// Follows every chip through real hands on the page, frame by frame. A chip is one thing: at any moment it's in one place, never in
// two and never in none, and it never jumps. Works with a mouse, and with real touches in Chromium.
// bun test/part.ts part.html QUICK && B=webkit N=25 SEED=1 node test/things.mjs   (B=firefox, or B=chromium TOUCH=1 for a phone and a finger)
import { createRequire } from 'module'; const pw = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const kind = process.env.B ?? 'webkit', touch = !!process.env.TOUCH, N = +(process.env.N ?? 25), seed0 = +(process.env.SEED ?? 1); let seed = seed0; const rnd = n => { seed = (seed * 16807) % 2147483647; return seed % n }
const b = await pw[kind].launch(process.env.EXE ? { executablePath: process.env.EXE } : {}), ctx = await b.newContext({ viewport: touch ? { width: 440, height: 728 } : { width: 1040, height: 728 }, deviceScaleFactor: 1, locale: 'en-US', hasTouch: touch, isMobile: touch && kind === 'chromium' }), p = await ctx.newPage(), errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/navigator.vibrate/.test(m.text()) && errs.push(m.text().slice(0, 200)))
await p.addInitScript(s => { let x = s; Math.random = () => (x = (x * 16807) % 2147483647) / 2147483647 }, seed0 * 7919 + 11)
await p.goto(process.env.URL ?? 'file:///tmp/part.html'); await p.waitForTimeout(1500)
await p.evaluate(() => {
  const W = (window.__w = { bad: [], frames: 0, last: null, t: 0, note: '', way: new Map() }), body = e => e.firstElementChild.getBoundingClientRect()
  const say = s => { if (W.bad.length < 12 && !W.bad.some(b => b.split('|')[1] === s.split('|')[1])) W.bad.push(s) }
  // What's drawn has to add up to what everybody has and what's in the middle, whatever the moment.
  const sum = () => { const S = window.__table, u = window.__mine; if (!S?.hand) return ''; const n = {}; for (const e of document.querySelectorAll('#app g.c[data-id],.hold g.c')) if (!e.closest('.ghost,.keys,.tag')) n[e.dataset.c] = (n[e.dataset.c] ?? 0) + 1; const pot = S.hand.over && !S.hand.over.still ? [0, 0, 0] : S.hand.pot, want = ['k', 'r', 'w'].map((_, i) => S.players.reduce((a, p) => a + p.has[i], pot[i])), got = ['k', 'r', 'w'].map(k => n[k] ?? 0); const places = [...document.querySelectorAll('[data-side],.me .fore,.pot .heap')].map(e => `${e.dataset.side ?? e.className}: ${e.querySelectorAll('g.c').length} chips, ${e.querySelectorAll('g.c[data-id]').length} known`).join('; '); return want.join() === got.join() ? '' : `drawn ${got}, there are ${want}; ${places}; pot ${S.hand.pot} over ${JSON.stringify(S.hand.over && { still: S.hand.over.still, back: S.hand.over.back })} just ${JSON.stringify(S.hand.just)} bets ${S.hand.seats.map(s => s.bet + ':' + s.put)} mine ${JSON.stringify({ out: u.out, lift: u.lift, hand: u.hand && { cols: u.hand.cols, front: u.hand.front, done: u.hand.done, c: u.hand.c, has: u.hand.has } })} has ${S.players.map(p => p.has)}` }
  // What moves a card just now, for the words of a failure.
  const trips = li => li.getAnimations({ subtree: true }).map(a => `${a.effect.target.tagName}.${a.effect.target.className} ${a.playState} ${Math.round(a.currentTime)}/${a.effect.getTiming().delay}+${a.effect.getTiming().duration} ${Object.keys(a.effect.getKeyframes()[0] ?? {}).filter(k => /transform|translate|opacity|scale/.test(k))}`).join(', ')
  const look = () => {
    const t = document.timeline.currentTime, dt = t - W.t, now = new Map(), boxes = new Map(), dark = x => { if (!x || x.id === 'app' || x.id === 'air') return false; let v = boxes.get(x); if (v == null) { const o = getComputedStyle(x); v = +o.opacity === 0 || o.visibility === 'hidden' || dark(x.parentElement); boxes.set(x, v) } return v }, dim = e => +getComputedStyle(e).opacity === 0 || dark(e.parentElement)
    for (const e of document.querySelectorAll('g.c[data-id]')) { if (e.closest('.ghost,.keys,.tag') || dim(e)) continue; const r = body(e), id = e.dataset.id, at = { x: r.x + r.width / 2, y: r.y + r.height / 2, k: e.dataset.c, in: e.closest('.hold') ? 'hand' : e.closest('.fore') ? 'front' : e.closest('[data-side]') ? 'bet' : e.closest('[data-won]') ? 'won' : e.closest('.heap') ? 'heap' : e.closest('.me') ? 'mine' : 'theirs' }; if (now.has(id)) say(`${W.note}|a ${at.k} chip is in two places: ${now.get(id).in} and ${at.in}`); now.set(id, at) }
    for (const e of document.querySelectorAll('[data-fly]')) { const g = e.querySelector('g.c'), r = body(g), id = e.dataset.fly, at = { x: r.x + r.width / 2, y: r.y + r.height / 2, k: g.dataset.c, in: 'air' }; if (now.has(id)) say(`${W.note}|a ${at.k} chip is in two places: ${now.get(id).in} and ${at.in}`); now.set(id, at) }
    { const s = sum(); if (s) say(`${W.note}|${s}`) }
    if (W.last && dt < 200) for (const [id, a] of W.last) { const z = now.get(id); if (!z) say(`${W.note}|a ${a.k} chip that was in: ${a.in} is gone`); else { const d = Math.hypot(a.x - z.x, a.y - z.y), most = 60 + dt * 5 + (a.in === 'hand' || z.in === 'hand' ? 400 : 0); if (d > most) say(`${W.note}|a ${a.k} chip jumped ${Math.round(d)} px in ${Math.round(dt)} ms, ${a.in} to ${z.in}`) } }
    if (W.last && dt < 200) for (const [id, z] of now) if (!W.last.has(id)) say(`${W.note}|a ${z.k} chip came from nowhere into: ${z.in}`)
    // Cards as well: each lies in one place, doesn't jump, and yours are there all the time from when you get them until the hand is over.
    const cards = new Map(), S = window.__table, me = S?.hand?.seats.find(s => s.id === S.me), whole = S?.hand && !S.hand.over && me && !me.folded ? S.hand.no : 0
    for (const li of document.querySelectorAll('.cards li[data-k]:not(.gap,.hole)')) { const k = li.dataset.k, id = k[0] === 'c' ? k : li.closest('.rival,.me').dataset.k + k, l = [...li.children].filter(e => e.matches('.card') && !dim(e)); if (!l.length) continue; const r = li.firstElementChild.getBoundingClientRect(), at = { x: r.x + r.width / 2, y: r.y + r.height / 2, mine: !!li.closest('.me'), li, trail: [...(W.cards?.get(id)?.trail ?? []).slice(-5), `${Math.round(t)}: ${Math.round(r.x)},${Math.round(r.y)} ${li.offsetLeft},${li.offsetTop} ${trips(li)}`] }; if (cards.has(id)) say(`${W.note}|card ${id} is in two places`); cards.set(id, at) }
    if (W.cards && dt < 200) for (const [id, a] of W.cards) { const z = cards.get(id); if (z) { const d = Math.hypot(a.x - z.x, a.y - z.y); if (d > 70 + dt * 9) say(`${W.note}|card ${id} jumped ${Math.round(d)} px in ${Math.round(dt)} ms${a.li === z.li ? '' : ', drawn anew'} [${z.trail.join(' / ')}]`) } else if (a.mine && whole && whole === W.whole) say(`${W.note}|card ${id} of mine is gone`) }
    W.cards = cards; W.whole = whole
    for (const [id, z] of now) { const w = W.way.get(id); if (!w) W.way.set(id, [z.in]); else if (w.at(-1) !== z.in) w.push(z.in) }
    W.last = now; W.t = t; W.frames++; requestAnimationFrame(look)
  }
  look()
})
const cdp = touch && kind === 'chromium' ? await ctx.newCDPSession(p) : null
const hand = cdp ? { at: [0, 0], async down(x, y) { this.at = [x, y]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }) }, async move(x, y, steps = 8) { const [a, c] = this.at; for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a + ((x - a) * i) / steps, y: c + ((y - c) * i) / steps }] }); await p.waitForTimeout(8) } this.at = [x, y] }, async up() { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) } }
  : { async down(x, y) { await p.mouse.move(x - 5, y - 2); await p.mouse.move(x, y); await p.waitForTimeout(60); await p.mouse.down() }, move: (x, y, steps = 8) => p.mouse.move(x, y, { steps }), up: () => p.mouse.up() }
const UP = touch ? 54 : 0 // what a finger carries is above it, so the finger has to be that much lower
p.setDefaultTimeout(1200)
const box = async s => { const l = p.locator(s), n = await l.count(); return n ? l.nth(rnd(n)).boundingBox().catch(() => null) : null }, mid = r => r && [r.x + r.width / 2, r.y + r.height / 2]
const st = () => p.evaluate(() => { const q = s => [...document.querySelectorAll(s)], sum = s => q(s).filter(e => !e.closest('.ghost')).reduce((n, e) => n + { k: 50, r: 10, w: 1 }[e.dataset.c], 0); return { all: sum('#app g.c[data-id]') + sum('.hold g.c'), hold: q('.hold').length, aim: q('[data-aim]').length, own: sum('.purse g.c'), front: sum('.me .fore g.c'), turn: !!document.querySelector('.bar:not(.wait) .keys [data-do=fold]'), go: document.querySelector('.keys .go')?.innerText.replace(/\s+/g, ' ') ?? '', pick: q('.choosing .fan').length, bar: !!document.querySelector('.bar:not(.wait)') } })
const steps = [], note = async s => { steps.push(s); await p.evaluate(s => { const W = window.__w; W.note = s; W.way = new Map([...W.last].map(([id, z]) => [id, [z.in]])) }, s) }
// The way each chip took during an act, from the place it lay in to the one it lies in now. This holds however slow the machine is.
const route = async (from, may, others) => { await p.waitForFunction(() => !document.querySelector('[data-fly]'), null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(60); const l = await p.evaluate(() => [...window.__w.way.values()].filter(w => w.length > 1)), why = await p.locator('.why').count(); if (why) may += `|${from}>hand(>air)*>${from}` // it can't be done there, and that's said
  for (const w of l) { const ok = w[0] === from ? may : others; if (ok && !new RegExp(`^(${ok})$`).test(w.join('>'))) errs.push(`${steps.at(-1)}: a chip went ${w.join(' > ')}`) } }
let done = 0
setTimeout(() => { console.log(`${kind} seed ${seed0}: STUCK after ${done} acts and ${Math.round(process.uptime())} s\n  WRONG it hangs\n  last: ${steps.slice(-4).join(' / ')}`, errs.join(' ')); process.exit(1) }, +(process.env.LIMIT ?? 110) * 1000).unref?.()
for (let i = 0; i < 400 && done < N; i++) {
  const s = await st()
  if ((await p.evaluate(() => window.__w.bad.length)) || errs.length) break
  if (s.pick && s.bar !== null) { // two cards, one dragged and one tapped, and now and then one taken back
    await p.waitForTimeout(700); const two = await st(); if (!two.pick) continue
    if (/Show/.test(two.go)) { await note('show two'); await p.keyboard.press('Space'); await p.waitForTimeout(900); continue }
    const c = mid(await box('.fan button.card')), g = mid(await box('.pub .gap')); if (!c || !g) { await p.waitForTimeout(200); continue }
    if (rnd(2)) { await note('a card dragged into its place'); await hand.down(...c); await hand.move(...g, 10); await hand.up() } else { await note('a card tapped'); await hand.down(...c); await hand.up() }
    await p.waitForTimeout(350); if (rnd(3) === 0) { const x = mid(await box('.pub .sel button')); if (x) { await note('a card dragged back'); await hand.down(...x); await hand.move(x[0], x[1] + 190, 8); await hand.up(); await p.waitForTimeout(400) } }
    continue
  }
  if (!s.turn && process.env.LOUD) console.log('   ', JSON.stringify(s), JSON.stringify(await p.evaluate(() => window.__w.bad)), (await p.locator('.cloth').innerText()).replace(/\s+/g, ' ').slice(0, 160))
  if (await p.locator('.bar:not(.wait) .keys [data-do=reset]').count()) { await note('start over'); await p.locator('.keys [data-do=reset]').click().catch(() => {}); await p.waitForTimeout(900); done++; continue }
  const won = await box('.me [data-do=stack]')
  if (won && rnd(2)) {
    await note('what I won touched')
    await hand.down(...mid(won))
    await hand.up()
    await route('won', 'won>air>mine', '')
  }
  if (!s.turn) { if (/Deal|Next/.test(s.go) && s.bar) { const d = mid(await box('button.deck')); if (d && rnd(2)) { await note('the top card dragged off the deck'); await hand.down(...d); await hand.move(d[0] - 120, d[1] - 160); await hand.up(); await p.waitForTimeout(500) } else { await note('deal'); await p.keyboard.press('Space') } } await p.waitForTimeout(250); continue }
  const what = rnd(10), slot = mid(await box('.slot:not([style*="--n0:0"])')), front = mid(await box('.me .fore button'))
  if (what < 2 && front) { const go = rnd(2) ? 'pile' : 'home'; await note(`what's in front dragged to the ${go}`); const t = mid(await box(go === 'pile' ? '.pot .heap' : '.purse')); await hand.down(...front); await hand.move(t[0], t[1] + UP); await p.waitForTimeout(60); await hand.up(); await p.waitForTimeout(420); await route('front', go === 'pile' ? 'front>hand(>air)*(>(bet|heap))*(>air)*(>(bet|heap|won|theirs))*' : 'front>hand(>air)*>mine', go === 'pile' ? '(?!mine).*' : '(?!mine).*') }
  else if (what === 2 && front) { await note('one in front touched'); await hand.down(...front); await hand.up(); await p.waitForTimeout(420); await route('front', 'front>air>mine', '(?!mine).*') }
  else if (what === 3) { await note('the button: ' + s.go); await p.keyboard.press('Space'); await p.waitForTimeout(500) }
  else if (slot) {
    const to = ['front', 'pile', 'person', 'nowhere', 'tap', 'tap', 'hold'][rnd(7)], t = to === 'front' ? mid(await p.locator('.me .spot').boundingBox().catch(() => null)) : to === 'pile' ? mid(await box('.pot .heap')) : to === 'person' ? mid(await box('.rival .own')) : to === 'nowhere' ? (touch ? [400, 660] : [20 + rnd(60), 300]) : null
    await note(`a stack: ${to}`); await hand.down(slot[0], slot[1] - (touch ? 0 : rnd(20))); if (to === 'hold') await p.waitForTimeout(300 + rnd(1200)); else if (rnd(3) === 0 && touch) await p.waitForTimeout(rnd(800)); if (t) { await hand.move(t[0], t[1] + (to === 'nowhere' ? 0 : UP)); await p.waitForTimeout(60) } await hand.up(); await p.waitForTimeout(420)
    if (to === 'nowhere') await route('mine', 'mine>hand(>air)*>mine', '(?!front).*'); else if (to === 'front') await route('mine', 'mine>hand(>air)*>(front|mine)', '(?!front).*'); else if (to === 'pile') await route('front', '(?!.*mine).*', '.*')
  }
  done++; await p.waitForTimeout(rnd(3) ? 650 : 60)
  const z = await st(); if (z.hold) { await p.waitForTimeout(2700); const y = await st(); if (y.hold) { errs.push('something is still in the hand'); break } }
  if (process.env.LOUD) console.log(done, steps.at(-1), JSON.stringify(await st()))
}
await p.waitForTimeout(700)
const w = await p.evaluate(() => ({ bad: window.__w.bad, frames: window.__w.frames })), last = await st()
if (last.aim && !last.turn) errs.push('outlines left')
console.log(`${kind}${touch ? ' touch' : ''} seed ${seed0}: ${done} acts, ${w.frames} frames`); for (const x of [...w.bad, ...errs]) console.log('  WRONG', x)
if (w.bad.length || errs.length) { console.log('  last: ' + steps.slice(-4).join(' / ')); await p.screenshot({ path: process.env.PIC ?? '/tmp/things.png' }) } else console.log('  every chip was in exactly one place all the time')
await b.close(); process.exit(w.bad.length || errs.length ? 1 : 0)
