// Pictures of every moment in moments.ts, without a server and without playing: node test/moments.mjs PAGE.html MOMENTS.json OUT_DIR 1520x942 [ko] [numbers]
import { createRequire } from 'module'; import fs from 'fs'
const pw = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const [file, json, out, size = '1520x942', lang = 'en', only = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number), html = fs.readFileSync(file, 'utf8'), all = JSON.parse(fs.readFileSync(json, 'utf8'))
const want = only ? only.split(',').map(Number) : all.map((_, i) => i + 1), dir = new URL('../', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
// What there is to see, as facts: every piece with its look, its words and its place. Two pictures of the same table are never quite the
// same to the pixel, and these are. changed.ts compares them.
const facts = async () => {
  for (const a of document.getAnimations()) try { a.finish() } catch { a.cancel() }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.codePointAt(0)) | 0; return h }
  return [...document.querySelectorAll('main *, dialog[open] *')].filter(e => !e.parentElement.closest('svg')).flatMap(e => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (r.width < 1 || r.height < 1 || s.visibility === 'hidden' || +s.opacity < .05) return []
    const words = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim()).join(' '), svg = e.matches('svg') ? hash(e.innerHTML.replace(/ data-[\w-]+="[^"]*"/g, '')) : 0
    return [[[e.tagName, e.getAttribute('class'), words, s.color, s.backgroundColor, s.borderColor, s.boxShadow, s.opacity, s.fontSize, s.fontWeight, svg].join('|'), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]
  })
}
const b = await pw[process.env.B ?? 'webkit'].launch(), phone = w < 700, bad = []
const one = async () => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, locale: lang })
  await c.route('**/*', r => { const u = new URL(r.request().url()); return u.pathname.startsWith('/art/') ? r.fulfill({ path: `${dir}art/${u.pathname.endsWith('.jpg') ? 'door.jpg' : 'courts.webp'}` }) : u.host === 'table.test' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.continue() })
  for (let n; (n = want.shift());) {
    const m = all[n - 1], p = await c.newPage(); p.on('pageerror', e => bad.push(`${n} ${e.message}`)); p.on('console', x => x.type() === 'error' && !/ERR_|Failed to load/.test(x.text()) && bad.push(`${n} ${x.text().slice(0, 200)}`))
    await p.addInitScript(({ view, keep, ws }) => { let lines = 0; for (const k in keep) localStorage.setItem(k, keep[k]); window.WebSocket = class { readyState = 1; constructor() { window.__ws = this; if (ws === 'drops' && lines++) return; setTimeout(() => ws === 'gone' ? this.onclose({ code: 4404 }) : this.onmessage({ data: JSON.stringify(view) }), 30); if (ws === 'drops') setTimeout(() => this.onclose({ code: 1006 }), 90) } send(x) { if (x.includes('"hi"')) setTimeout(() => this.onmessage({ data: '{"hi":1}' })); else (window.__sent ??= []).push(x) } close() {} } }, m)
    await p.goto(`http://table.test${m.path ?? '/t/x'}?lang=${lang}`); await p.waitForTimeout(1150); if (m.menu) await p.click('.menu'); if (m.menu || m.ws === 'drops') await p.waitForTimeout(500)
    const name = `${out}/${String(n).padStart(2, '0')}`; fs.writeFileSync(`${name}.json`, JSON.stringify(await p.evaluate(facts))); await p.screenshot({ path: `${name}.png` }); await p.close()
  }
}
await Promise.all([one(), one(), one()]); await b.close()
console.log(bad.length ? [...new Set(bad)].join('\n') : 'no errors')
