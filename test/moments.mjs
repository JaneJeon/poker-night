// Pictures of every moment in moments.ts, without a server and without playing: node test/moments.mjs PAGE.html MOMENTS.json OUT_DIR 1520x942 [ko] [numbers]
import { createRequire } from 'module'; import fs from 'fs'
import { act } from './hand.mjs'
const { webkit } = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const [file, json, out, size = '1520x942', lang = 'en', only = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number), html = fs.readFileSync(file, 'utf8'), all = JSON.parse(fs.readFileSync(json, 'utf8'))
const want = only ? only.split(',').map(Number) : all.map((_, i) => i + 1), dir = new URL('../', import.meta.url).pathname
fs.mkdirSync(out, { recursive: true })
const b = await webkit.launch(), phone = w < 700, bad = []
const one = async () => {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, locale: lang })
  await c.route('**/*', r => { const u = new URL(r.request().url()); return u.pathname.startsWith('/art/') ? r.fulfill({ path: `${dir}art/${u.pathname.endsWith('.jpg') ? 'door.jpg' : 'courts.webp'}` }) : u.host === 'table.test' ? r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : r.continue() })
  for (let n; (n = want.shift());) {
    const m = all[n - 1], p = await c.newPage(); p.on('pageerror', e => bad.push(`${n} ${e.message}`)); p.on('console', x => x.type() === 'error' && !/ERR_|Failed to load/.test(x.text()) && bad.push(`${n} ${x.text().slice(0, 200)}`))
    await p.addInitScript(({ view, keep, ws }) => { for (const k in keep) localStorage.setItem(k, keep[k]); window.WebSocket = class { readyState = 1; constructor() { window.__ws = this; setTimeout(() => ws === 'gone' ? this.onclose({ code: 4404 }) : this.onmessage({ data: JSON.stringify(view) }), 30) } send(x) { if (x.includes('"hi"')) setTimeout(() => this.onmessage({ data: '{"hi":1}' })); else (window.__sent ??= []).push(x) } close() {} } }, m)
    await p.goto(`http://table.test${m.path ?? '/t/x'}?lang=${lang}`); await p.waitForTimeout(1150); await act(p, m.doing)
    await p.screenshot({ path: `${out}/${String(n).padStart(2, '0')}.png` }); await p.close()
  }
}
await Promise.all([one(), one(), one()]); await b.close()
console.log(bad.length ? [...new Set(bad)].join('\n') : 'no errors')
