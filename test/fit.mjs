// Measures instead of looking: every moment of a hand, on an iPhone 17 and a MacBook Air, in both languages. Fails when something sticks out of the
// screen, when a word is cut off, or when a word or number lies on another word, a card or a chip.
// bun test/moments.ts > /tmp/moments.json && node test/fit.mjs dist/page.html /tmp/moments.json [402x681,1470x800] [3,14] [PICTURES_DIR]
import { createRequire } from 'module'; import fs from 'fs'
import { act, pickEveryTwo } from './hand.mjs'
const { webkit } = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const [file, json, sizes = '402x681,1470x800', only = '', pics = ''] = process.argv.slice(2), html = fs.readFileSync(file, 'utf8'), all = JSON.parse(fs.readFileSync(json, 'utf8')), dir = new URL('../', import.meta.url).pathname
const want = only ? only.split(',').map(Number) : all.map((_, i) => i + 1), found = new Map(); let looked = 0
// What comes from elsewhere, the fonts, is fetched once and not again for every page.
const fetched = new Map()
const elsewhere = async route => {
  const url = route.request().url()
  if (!fetched.has(url)) fetched.set(url, route.fetch().then(async answer => ({ contentType: answer.headers()['content-type'], headers: { 'access-control-allow-origin': '*' }, body: await answer.body() })))
  await route.fulfill(await fetched.get(url))
}
const b = await webkit.launch(), jobs = sizes.split(',').flatMap(s => ['en', 'ko'].flatMap(lang => [0, 1].map(half => ({ s, lang, half }))))
const measure = () => {
  const W = innerWidth, H = innerHeight, out = [], q = s => [...document.querySelectorAll(s)], vis = e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && +getComputedStyle(e).opacity > .05 && !e.closest('.next0,#air,.edge,.back') }
  const name = e => (e.innerText || e.getAttribute?.('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 26) || (e.className?.baseVal ?? e.className) || e.tagName
  const range = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
  const things = [...q('.cards li>.card:not(.back,.edge),.cards li>.back').filter(e => !(e.matches('.back') && e.nextElementSibling)).map(e => ['card', e, e.getBoundingClientRect()]), ...q('.stock .stack,.bets .stack,.heap .stack').filter(vis).map(e => ['chips', e, e.getBoundingClientRect()])]
  for (const e of q('.deck>svg').filter(vis)) things.push(['the deck', e, e.getBoundingClientRect()])
  const words = q('h1,h2,.cnt,.word,.cost,.say b,.say small,.sum,.round,.did,.lead,.keys button,.send,.menu,.small,.seat :is(p:not(.own),label,input,button),.door :is(p.err,button),.scores :is(b,small),.scores-heading').filter(vis).map(e => ['word', e, e.matches('button,input,h2') ? e.getBoundingClientRect() : range(e)])
  const paper = document.querySelector('#box[open]')?.getBoundingClientRect(), me = document.querySelector('.me')?.getBoundingClientRect()
  if (paper && me && Math.min(paper.bottom, me.bottom) - Math.max(paper.top, me.top) > 2) out.push(`the paper lies ${Math.round(paper.bottom - me.top)} over your own place`)
  const off = r => Math.max(-r.left, r.right - W, -r.top, r.bottom - H)
  for (const [k, e, r] of [...things, ...words]) if (off(r) > 1.5) out.push(`${k} "${name(e)}" sticks out by ${Math.round(off(r))}`)
  for (const e of q('.keys button,.seat button,.ways button')) { const r = range(e), o = e.getBoundingClientRect(); if (Math.max(o.left - r.left, r.right - o.right) > 1) out.push(`button "${name(e)}" is too small for its text`) }
  // whoever types their name can see it
  for (const e of q('#name')) { const r = e.getBoundingClientRect(); if (r.width < Math.min(W * .5, 220)) out.push(`the name field is only ${Math.round(r.width)} wide`) }
  // a card or a chip you're meant to touch is big enough to touch, and nobody's cards are too small to read
  for (const e of q('.me .cards li')) { const r = e.lastElementChild?.getBoundingClientRect(), w = e.lastElementChild?.offsetWidth; if (r && w && w < Math.min(W * .17, 84)) { out.push(`your cards are only ${w} wide`); break } }
  for (const e of q('.rival .card')) if (e.offsetWidth < 38) { out.push(`somebody's cards are only ${e.offsetWidth} wide`); break }
  // On a phone with four people the others' things are as big as the room allows. These are parts of the screen's width, so that
  // nobody makes them smaller without noticing.
  if (W < 700 && document.querySelector('.n3')) {
    const least = (what, sizes, part) => {
      const size = Math.min(...sizes)
      if (size < W * part) out.push(`the others' ${what} only ${Math.round(size)}`)
    }
    const apart = things => things.slice(1).map((thing, i) => thing.getBoundingClientRect().left - things[i].getBoundingClientRect().left)
    least('numbers are', q('.rival .n').map(number => parseFloat(getComputedStyle(number).fontSize)), .047)
    least('chips are', q('.rival .own .stack').map(stack => stack.getBoundingClientRect().width), .068)
    least('cards are', q('.rival .card').map(card => card.offsetWidth), .14)
    for (const hand of q('.rival .cards')) least('cards show', apart([...hand.querySelectorAll('.card:not(.back)')]), .034)
  }
  for (const e of q('.purse .stack')) if (e.getBoundingClientRect().width < 34) { out.push('your chips are too small to touch'); break }
  // What begins on the left begins on one line and what ends on the right ends on one line. On a laptop everybody else's things share
  // a middle instead.
  const strip = document.querySelector('.strip')
  const box = e => e.getBoundingClientRect()
  if (strip && W < 700 && H > W) {
    const pad = parseFloat(getComputedStyle(strip).paddingLeft)
    const first = selector => q(selector).filter(vis).slice(0, 1)
    const last = selector => q(selector).filter(vis).slice(-1)
    const ofEach = (row, selector, which) => q(row).flatMap(e => [...e.querySelectorAll(selector)].filter(vis).slice(...which))
    const begins = [
      ...[...q('.round,.rival h2,.say b,.mine>*')].filter(vis).map(e => [e, range(e)]),
      ...[...ofEach('.rival', '.own .stack', [0, 1]), ...first('.me .pub li>:is(.card:not(.back),.gap)'), ...first('.me .all li>.card'), ...first('.purse .stack'), ...first('.keys button')].map(e => [e, box(e)]),
    ]
    const ends = [...last('.menu svg'), ...ofEach('.rival', '.cards li:last-child>.card', [-1]), ...last('.me :is(.sec,.all) li:last-child>.card'), ...last('.me>.deck path'), ...last('.keys button')].map(e => [e, box(e)])
    for (const [e, r] of begins) if (Math.abs(r.left - pad) > 1) out.push(`${e.tagName.toLowerCase()} "${name(e)}" begins beside the left line by ${Math.round(r.left - pad)}`)
    for (const [e, r] of ends) if (Math.abs(W - pad - r.right) > 1) out.push(`${e.tagName.toLowerCase()} "${name(e)}" ends beside the right line by ${Math.round(r.right - W + pad)}`)
  }
  if (strip && W >= 900) {
    const middle = r => (r.left + r.right) / 2
    for (const person of q('.rivals .rival')) {
      const things = [range(person.querySelector('h2') ?? person), box(person.querySelector('.own')), ...[...person.querySelectorAll('.cards')].map(box).filter(cards => cards.width > 1 && cards.top > box(person.querySelector('.own')).top + 20)]
      const apart = Math.max(...things.map(middle)) - Math.min(...things.map(middle))
      if (person.querySelector('h2') && apart > 1) out.push(`"${name(person.querySelector('h2'))}", the stacks and the cards don't share a middle by ${Math.round(apart)}`)
    }
  }
  if (strip && W >= 900 && !document.querySelector('.choosing')) {
    const begins = [...[...q('.say b'), ...q('.say small')].filter(vis).map(range), ...q('.me .pub .card, .me .all .card').filter(vis).slice(0, 1).map(box)].map(r => r.left)
    if (begins.length > 1 && Math.max(...begins) - Math.min(...begins) > 1) out.push(`your words and your cards begin ${Math.round(Math.max(...begins) - Math.min(...begins))} beside each other`)
  }
  const over = (a, b) => Math.min(Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))
  words.forEach(([, e, r], i) => {
    for (const [, f, s] of words.slice(i + 1)) if (!e.contains(f) && !f.contains(e) && !f.closest('.langs') && !e.closest('#box') === !f.closest('#box') && over(r, s) > 2.5) out.push(`"${name(e)}" and "${name(f)}" lie on each other`)
    if (!e.matches('button,h1') && !(document.querySelector('.fan') && e.matches('.cnt'))) for (const [k, f, s] of things) if (over({ left: r.left, right: r.right, top: r.top + r.height * .18, bottom: r.bottom - r.height * .18 }, s) > 3) { out.push(`"${name(e)}" lies on ${k === 'card' ? 'a card' : k}`); break }
  })
  return [...new Set(out)]
}
const work = async () => {
  for (let j; (j = jobs.shift());) {
    const [w, h] = j.s.split('x').map(Number), phone = w < 700, c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: pics ? 2 : 1, hasTouch: phone, isMobile: phone, locale: j.lang })
    await c.route('**/*', r => { const u = new URL(r.request().url()); return u.pathname.startsWith('/art/') ? r.fulfill({ path: `${dir}art/${u.pathname.endsWith('.jpg') ? 'door.jpg' : 'courts.webp'}` }) : u.host === 'table.test' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : elsewhere(r) })
    for (const n of want.filter((_, i) => i % 2 === j.half)) {
      const p = await c.newPage(); await p.addInitScript(({ view, keep, ws }) => { for (const k in keep) localStorage.setItem(k, keep[k]); window.WebSocket = class { readyState = 1; constructor() { setTimeout(() => ws === 'gone' ? this.onclose({ code: 4404 }) : this.onmessage({ data: JSON.stringify(view) }), 20) } send(x) { if (x.includes('"hi"')) setTimeout(() => this.onmessage({ data: '{"hi":1}' })) } close() {} } }, all[n - 1])
      await p.goto(`http://table.test${all[n - 1].path ?? '/t/x'}?lang=${j.lang}`); await p.waitForTimeout(700); looked++
      await act(p, all[n - 1].doing)
      const faults = await p.evaluate(measure)
      if (all[n - 1].name === 'Choose two to show') faults.push(...await pickEveryTwo(p))
      for (const x of faults) { const k = `${n}. ${all[n - 1].name ?? all[n - 1].title ?? ''}: ${x.replace(/\d+$/, '')}`, f = found.get(k) ?? found.set(k, []).get(k); f.push(`${j.s}${j.lang === 'ko' ? 'ko' : ''}${(x.match(/ (\d+)$/) ?? [''])[0].replace(' ', '+')}`) }
      if (pics) { fs.mkdirSync(pics, { recursive: true }); await p.screenshot({ path: `${pics}/${j.s}-${j.lang}-${n}.png` }) }
      await p.close()
    }
    await c.close()
  }
}
await Promise.all([work(), work(), work(), work()]); await b.close()
for (const [k, v] of [...found].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(v.length).padStart(3)}  ${k}   ${v.slice(0, 4).join(' ')}${v.length > 4 ? ' …' : ''}`)
// KNOWN: how many of these the last version had. Fewer is fine, one more isn't, so nothing gets worse while the rest is being repaired.
const known = +(process.env.KNOWN ?? 0); console.log(`${looked} looked at, ${found.size} kinds of trouble${known ? `, ${known} known` : ''}`); process.exit(found.size > known ? 1 : 0)
