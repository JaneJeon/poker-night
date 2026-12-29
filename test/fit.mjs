// Measures instead of looking: every moment of a hand, on many screens, in both languages. Fails when something sticks out of the
// screen, when a word is cut off, or when a word or number lies on another word, a card or a chip.
// bun test/moments.ts > /tmp/moments.json && node test/fit.mjs dist/page.html /tmp/moments.json [402x666,1040x728] [3,14] [PICTURES_DIR]
import { createRequire } from 'module'; import fs from 'fs'
const pw = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const [file, json, sizes = '440x728,402x666,402x778,375x553,390x664,393x655,430x739,440x763,360x640,1040x728,1440x780', only = '', pics = ''] = process.argv.slice(2), html = fs.readFileSync(file, 'utf8'), all = JSON.parse(fs.readFileSync(json, 'utf8')), dir = new URL('../', import.meta.url).pathname
const want = only ? only.split(',').map(Number) : all.map((_, i) => i + 1), found = new Map(), faults = new Set(); let looked = 0
const b = await pw[process.env.B ?? 'webkit'].launch(), jobs = sizes.split(',').flatMap(s => ['en', 'ko'].map(lang => ({ s, lang })))
const measure = () => {
  const W = innerWidth, H = innerHeight, out = [], q = s => [...document.querySelectorAll(s)], vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && +getComputedStyle(e).opacity > .05 && !e.closest('.next0,#air,.edge,.back') }
  const what = e => { const [own] = [...e.classList], up = e.parentElement.classList[0] ?? ''; return own ?? `${up} ${e.localName}`.trim() }
  const name = e => `${(e.innerText || e.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 26) || e.className?.baseVal || e.className || e.tagName}‹${what(e)}›`
  const range = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const things = [...q('.cards li>.card:not(.back,.edge),.cards li>.back').filter(e => !(e.matches('.back') && e.nextElementSibling)).map(e => ['card', e, e.getBoundingClientRect()]), ...q('.stock .stack,.bets .stack,.heap .stack').filter(vis).map(e => ['chips', e, e.getBoundingClientRect()])]
  const words = q('h1,h2,.cnt,.word,.cost,.say b,.say small,.sum,.round,.did,.lead,.keys button,.send,.small,.seat :is(p,label,input,button),.door :is(p.err,button)').filter(vis).map(e => ['word', e, e.matches('button,input') ? e.getBoundingClientRect() : range(e)])
  const off = r => Math.max(-r.left, r.right - W, -r.top, r.bottom - H)
  for (const [k, e, r] of [...things, ...words]) if (off(r) > 1.5) out.push(`${k} "${name(e)}" sticks out by ${Math.round(off(r))}`)
  for (const e of q('.keys button,.seat button,.ways button')) { const r = range(e), o = e.getBoundingClientRect(); if (Math.max(o.left - r.left, r.right - o.right) > 1) out.push(`button "${name(e)}" is too small for its text`) }
  // whoever types their name can see it
  for (const e of q('#name')) { const r = e.getBoundingClientRect(); if (r.width < Math.min(W * .5, 220)) out.push(`the name field is only ${Math.round(r.width)} wide`) }
  // a card or a chip you're meant to touch is big enough to touch, and nobody's cards are too small to read
  for (const e of q('.me .cards li')) { const r = e.lastElementChild?.getBoundingClientRect(), w = e.lastElementChild?.offsetWidth; if (r && w && w < Math.min(W * .17, 84)) { out.push(`your cards are only ${w} wide`); break } }
  for (const e of q('.rival .card')) if (e.offsetWidth < 38) { out.push(`somebody's cards are only ${e.offsetWidth} wide`); break }
  for (const e of q('.purse .stack')) if (e.getBoundingClientRect().width < 34) { out.push('your chips are too small to touch'); break }
  const over = (a, b) => Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  words.forEach(([, e, r], i) => {
    for (const [, f, s] of words.slice(i + 1)) if (!e.contains(f) && !f.contains(e) && !f.closest('.langs') && over(r, s) > 2.5) out.push(`"${name(e)}" and "${name(f)}" lie on each other`)
    if (!e.matches('button,h1') && !(document.querySelector('.fan') && e.matches('.cnt'))) for (const [k, f, s] of things) if (over({ left: r.left, right: r.right, top: r.top + r.height * .18, bottom: r.bottom - r.height * .18 }, s) > 3) { out.push(`"${name(e)}" lies on ${k === 'card' ? 'a card' : 'chips'}`); break }
  })
  return [...new Set(out)]
}
const work = async () => {
  for (let j; (j = jobs.shift());) {
    const [w, h] = j.s.split('x').map(Number), phone = w < 700, c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: pics ? 2 : 1, hasTouch: phone, isMobile: phone, locale: j.lang })
    await c.route('**/*', r => { const u = new URL(r.request().url()); return u.pathname.startsWith('/art/') ? r.fulfill({ path: `${dir}art/${u.pathname.endsWith('.jpg') ? 'door.jpg' : 'courts.webp'}` }) : u.host === 'table.test' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.continue() })
    for (const n of want) {
      const p = await c.newPage(); await p.addInitScript(({ view, keep, ws }) => { let lines = 0; for (const k in keep) localStorage.setItem(k, keep[k]); window.WebSocket = class { readyState = 1; constructor() { if (ws === 'drops' && lines++) return; setTimeout(() => ws === 'gone' ? this.onclose({ code: 4404 }) : this.onmessage({ data: JSON.stringify(view) }), 20); if (ws === 'drops') setTimeout(() => this.onclose({ code: 1006 }), 90) } send(x) { if (x.includes('"hi"')) setTimeout(() => this.onmessage({ data: '{"hi":1}' })) } close() {} } }, all[n - 1])
      await p.goto(`http://table.test${all[n - 1].path ?? '/t/x'}?lang=${j.lang}`); await p.waitForTimeout(700); if (all[n - 1].menu) await p.click('.menu'); if (all[n - 1].menu || all[n - 1].ws === 'drops') await p.waitForTimeout(700); looked++
      for (const x of await p.evaluate(measure)) { faults.add(`${phone ? 'phone' : 'laptop'}: ${x.replace(/"[^"]*?‹([^›]*)›"/g, '$1').replace(/\d+/g, '#')}`); const k = `${n}. ${all[n - 1].name}: ${x.replace(/\d+$/, '').replace(/‹[^›]*›/g, '')}`, f = found.get(k) ?? found.set(k, []).get(k); f.push(`${j.s}${j.lang === 'ko' ? 'ko' : ''}${(x.match(/ (\d+)$/) ?? [''])[0].replace(' ', '+')}`) }
      if (pics) { fs.mkdirSync(pics, { recursive: true }); await p.screenshot({ path: `${pics}/${j.s}-${j.lang}-${n}.png` }) }
      await p.close()
    }
    await c.close()
  }
}
await Promise.all([work(), work(), work()]); await b.close()
for (const [k, v] of [...found].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(v.length).padStart(3)}  ${k}   ${v.slice(0, 4).join(' ')}${v.length > 4 ? ' …' : ''}`)
// The same fault in ten moments is one fault. Those in known.txt are waiting for repair, one a line. A repair takes its line out. A fault
// that isn't in there fails.
const known = new Set(fs.readFileSync(new URL('known.txt', import.meta.url), 'utf8').split('\n').filter(Boolean))
const added = [...faults].filter(fault => !known.has(fault)).sort()
console.log(`${looked} looked at, ${faults.size} faults, ${added.length} of them new`)
for (const fault of added) console.log(`new: ${fault}`)
process.exit(added.length ? 1 : 0)
