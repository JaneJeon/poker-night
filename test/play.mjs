// Plays practice hands with a mouse and the space bar, without pictures. Says what went wrong, if anything.
import { createRequire } from 'module'; const pw = createRequire(process.env.PLAYWRIGHT ?? '/opt/npm-tools/')('playwright')
const b = await pw[process.env.B ?? 'webkit'].launch(), p = await (await b.newContext({ viewport: { width: 1520, height: 942 }, locale: 'en-US' })).newPage(), bad = []
p.on('pageerror', e => bad.push('ERR ' + e.message)); p.on('console', m => m.type() === 'error' && bad.push('CON ' + m.text().slice(0, 300)))
let last = null, start = null; const seen = [0, 0, 0]
await p.exposeFunction('heard', data => { try { const m = JSON.parse(data); if (m.no && typeof m.no === 'string') bad.push('server said no: ' + m.no); if (!m.players) return; last = m; const all = [0, 1, 2].map(i => m.players.reduce((n, x) => n + x.has[i], 0) + (m.hand && !m.hand.over ? m.hand.pot[i] : 0)); start ??= all; if (all.join() !== start.join()) bad.push(`chips changed: ${start} -> ${all}`) } catch {} })
// There's no server and no network here, so what the page is told is listened to where the page gets it.
await p.addInitScript(() => { let open; Object.defineProperty(window, 'solo', { get: () => open && ((...a) => { const line = open(...a); let f; Object.defineProperty(line, 'onmessage', { get: () => f, set: g => { f = e => { window.heard(e.data); g(e) } } }); return line }), set: f => { open = f } }) })
const w = ms => p.waitForTimeout(ms), has = q => p.locator(q).count(), t0 = Date.now(), log = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...x)
await p.goto((process.env.BASE ?? 'http://localhost:3000') + '/solo'); await p.waitForSelector('.me'); await w(1200)
const point = async (kind, n) => { // points at the nth chip from the top of a stack, the way it lies once it's open
  const s = p.locator(`.slot[data-arg=${kind}]`).last(), r = await s.locator('.stack').boundingBox(), x = r.x + r.width / 2; await p.mouse.move(700, 560); await w(30)
  const top = await s.evaluate(e => e.querySelector('g.c:last-of-type').getBoundingClientRect().top); await p.mouse.move(x, top + 8); await w(150)
  if (n > 1) { const y = await s.evaluate((e, n) => { const l = [...e.querySelectorAll('g.c')].reverse(); return l[Math.min(n, l.length) - 1].firstElementChild.getBoundingClientRect().bottom - 6 }, n); await p.mouse.move(x, y); await w(150) }
  return +(await s.evaluate(e => e.style.getPropertyValue('--u')))
}
let tested = 0, hands = 0
for (let i = 0; i < 2600 && hands < (+process.env.HANDS || 3); i++) {
  if (await has('.bar:not(.wait) .keys [data-do=reset]')) { log('out of chips or won everything'); break }
  if (await has('.choosing .fan') && !await has('.bar.wait')) { await w(900); await p.locator('.fan [data-do=mark]').nth(0).click(); await w(200); await p.locator('.fan [data-do=mark]').nth(1).click(); await p.keyboard.press(' '); await w(500); log('two picked and one Space:', await has('.choosing') ? 'NOT SENT' : 'sent'); if (await has('.choosing')) bad.push('space was swallowed'); continue }
  if (await has('.bar:not(.wait) .keys [data-do=deal]')) { const over = !!last.hand?.over; if (over) { hands++; log('hand over:', (await p.locator('.cloth').innerText()).replace(/\s+/g, ' ').slice(0, 260)) } await w(450); await p.keyboard.press(' '); await w(400); continue }
  if (await has('.bar:not(.wait) .keys :is([data-do=call],[data-do=check],[data-do=swap],[data-do=raise])')) {
    await w(450)
    if (tested === 0 && last.options?.max >= 3 && last.options.check) { tested = 1
      const a = await point('w', 3); await p.mouse.down(); await p.mouse.up(); await w(250); const taken = await p.evaluate(() => document.querySelector('.keys .go')?.innerText); log('pointed at the 3rd, shows', a, '| button', taken?.replace(/\s+/g, ' ')); if (!taken?.includes(String(a))) bad.push('button and stack disagree'); await w(400)
      const y = await point('r', 1); await p.mouse.down(); const q = await p.locator('.rival').nth(0).boundingBox(); await p.mouse.move(q.x + q.width / 2, q.y + q.height * .55, { steps: 6 }); await w(80); log('over a bot:', await p.evaluate(() => document.querySelector('#air .tag')?.innerText)); await p.mouse.up(); await w(900) ; continue }
    if (tested < 2 && !last.options?.check) { tested = 2; const a = await point('w', Math.min(8, last.options.call)); log('to call', last.options.call, 'pointing shows', a) ; await p.mouse.down(); const z = await p.locator('.pot .heap').boundingBox(); await p.mouse.move(z.x + 25, z.y + 20, { steps: 6 }); await w(80); log('over the pile:', await p.evaluate(() => document.querySelector('#air .tag')?.innerText)); await p.mouse.up(); await w(900); continue }
    if (process.env.LOUD) log('press', (await p.evaluate(() => [...document.querySelectorAll('.keys button')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).join(' | ') + ' // ' + (document.querySelector('.me .say')?.innerText ?? '').replace(/\s+/g, ' '))), JSON.stringify(last.options), last.hand.turn); await p.keyboard.press(' '); await w(500); continue
  }
  await w(60)
}
log(hands, 'hands'); console.log(bad.length ? [...new Set(bad)].join('\n') : 'nothing went wrong'); await b.close(); process.exit(bad.length || !hands ? 1 : 0)
