// Opens everything that can be opened, on every kind of screen, in light and dark, and measures whether each word can be
// read against what's really behind it. Also: is everything that can be pressed big enough and on the screen?
//   node test/panels.mjs URL [SIZES] [OUT]       e.g. http://localhost:3000/t/dev
import { createRequire } from 'module'
const { webkit, devices } = createRequire('/opt/npm-tools/')('playwright')
const [url, sizes = '1520x942,1254x700,393x655,360x600,740x330,820x1180', out = ''] = process.argv.slice(2), b = await webkit.launch(), lab = await (await b.newContext()).newPage()
let bad = 0, seen = 0
async function read(p, name) {
  const words = await p.evaluate(() => {
    const top = document.querySelector('dialog[open]'), l = []
    for (const e of (top ?? document.getElementById('app')).querySelectorAll('*')) {
      const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()); if (!own.length || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      const r = document.createRange(); r.selectNodeContents(own[0]); const q = r.getBoundingClientRect(), v = (e.closest('dialog') ?? document.documentElement).getBoundingClientRect(); if (q.width < 3 || q.top < v.top || q.bottom > Math.min(v.bottom, innerHeight)) continue
      const s = getComputedStyle(e); l.push({ t: own[0].data.trim().slice(0, 30), c: s.color, size: parseFloat(s.fontSize), bold: +s.fontWeight >= 700, off: !!e.closest(':disabled'), x: q.x, y: q.y, w: q.width, h: q.height })
    }
    const taps = [...(top ?? document).querySelectorAll('button:enabled,a')].filter(e => e.checkVisibility()).map(e => { const r = e.getBoundingClientRect(), pad = ['::after', '::before'].some(q => { const a = getComputedStyle(e, q); return a.content !== 'none' && a.position === 'absolute' }) ? 9 : 0; return { t: (e.innerText || e.ariaLabel || e.dataset.do || '').trim().slice(0, 24), w: r.width + pad * 2, h: r.height + pad * 2, x: r.x, y: r.y, r: r.right, b: r.bottom, in: !!e.closest('dialog,.credit,.door') } })
    return { l, taps, W: innerWidth, H: innerHeight }
  })
  const st = await p.addStyleTag({ content: '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important}' }); const png = (await p.screenshot({ scale: 'css' })).toString('base64'); await st.evaluate(e => e.remove())
  if (out) await p.screenshot({ path: `${out}-${name.replace(/\W+/g, '-')}.png` })
  const res = await lab.evaluate(async ({ png, l }) => {
    const i = new Image(); i.src = 'data:image/png;base64,' + png; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0)
    const lum = a => { const [r, q, z] = a.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * q + .0722 * z }
    return l.map(e => { const x = Math.max(0, e.x | 0), y = Math.max(0, e.y | 0), d = g.getImageData(x, y, Math.max(1, Math.min(c.width - x, e.w)), Math.max(1, Math.min(c.height - y, e.h))).data; let s = [0, 0, 0], n = 0; for (let k = 0; k < d.length; k += 4 * 7) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; n++ } const f = (e.c.match(/[\d.]+/g) ?? []).map(Number), A = lum(s.map(v => v / n)), B = lum(f.slice(0, 3)); return { ...e, k: (Math.max(A, B) + .05) / (Math.min(A, B) + .05) } })
  }, { png, l: words.l })
  for (const e of res) { seen++; const need = e.off ? 2.5 : e.size >= 24 || (e.bold && e.size >= 18.6) ? 3 : 4.5; if (e.k < need) { bad++; console.log(`  hard to read  ${name}: "${e.t}" ${e.k.toFixed(1)} of ${need}, ${e.size.toFixed(0)}px`) } if (e.size < 13) { bad++; console.log(`  tiny  ${name}: "${e.t}" ${e.size.toFixed(0)}px`) } }
  for (const t of words.taps) { if (t.w < 5) continue; if (t.x < -2 || t.r > words.W + 2 || (!t.in && t.b > words.H + 2)) { bad++; console.log(`  off the screen  ${name}: ${t.t} ${t.x | 0}-${t.r | 0},${t.y | 0}-${t.b | 0}`) } if (!t.in && Math.min(t.w, t.h) < 40) { bad++; console.log(`  hard to hit  ${name}: ${t.t} ${t.w | 0}x${t.h | 0}`) } }
}
for (const s of sizes.split(',')) for (const lang of ['en-US', 'ko-KR']) for (const dark of [false, true]) {
  const [w0, h0] = s.split('x').map(Number), c = await b.newContext({ ...(Math.min(w0, h0) < 600 ? devices['iPhone 13'] : {}), viewport: { width: w0, height: h0 }, locale: lang, colorScheme: dark ? 'dark' : 'light' }), p = await c.newPage(), n = `${s} ${lang.slice(0, 2)}${dark ? ' dark' : ''}`
  p.on('pageerror', e => { bad++; console.log('  ERROR', n, String(e)) })
  await p.goto(url); await p.waitForSelector('.door,.me'); await p.waitForTimeout(500); await read(p, n + ' door')
  await p.goto(url + '/practice'); await p.waitForSelector('.me'); await p.waitForTimeout(900); await read(p, n + ' table')
  await p.locator('[data-do=sheet]').first().click(); await p.waitForTimeout(350); await read(p, n + ' menu')
  const inner = p.locator('#box [data-do=case]'); if (await inner.count()) { await inner.click(); await p.waitForTimeout(350); await read(p, n + ' change') } else if (await p.evaluate(() => { document.getElementById('box').close(); return !!document.querySelector('[data-do=case]') })) { await p.locator('[data-do=case]').click(); await p.waitForTimeout(350); await read(p, n + ' change') }
  await c.close()
}
console.log(bad ? `${bad} problems in ${seen} words` : `all ${seen} words can be read`)
await b.close(); process.exit(bad ? 1 : 0)
