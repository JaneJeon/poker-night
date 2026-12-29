// A whole evening: four people on four devices play at random, with raises, all-ins, folds and changes.
//   node test/evening.mjs URL HANDS        e.g. http://localhost:3000/t/dev 12
// After every hand: the chips add up, everyone sees the same table, and nobody was ever sent a card they shouldn't see.
import { createRequire } from 'module'
const { webkit, devices } = createRequire('/opt/npm-tools/')('playwright')
const [url, want = '12', shots = ''] = process.argv.slice(2), b = await webkit.launch(), wait = ms => new Promise(r => setTimeout(r, ms)), r = n => Math.floor(Math.random() * n)
const who = [['Jane', 'en-US', 1440, 860], ['엄마', 'ko-KR', 390, 664], ['아빠', 'ko-KR', 375, 553], ['Nari', 'en-US', 1280, 700]], all = [], n = { showdown: 0, folds: 0, side: 0, allin: 0, raise: 0, swap: 0, refill: 0, leaks: 0, bad: 0, drops: 0, errors: 0 }
for (const [name, locale, width, height] of who) {
  const c = await b.newContext({ ...(width < 600 ? devices['iPhone 13'] : {}), viewport: { width, height }, locale }), p = await c.newPage(); p.who = name; p.msgs = []
  p.on('pageerror', e => { n.errors++; console.log('ERROR', name, String(e)) }); p.on('console', m => m.type() === 'error' && (n.errors++, console.log('ERROR', name, m.text())))
  p.on('websocket', w => { w.on('framereceived', f => { const m = JSON.parse(f.payload); if (!m.players) return; p.msgs = [m]; for (const s of m.hand?.seats ?? []) if (s.id !== m.me && s.down && !(m.hand.over?.shown ?? m.hand.showing ?? []).includes(s.id)) n.leaks++ }); w.on('close', () => n.drops++) })
  await p.goto(url); await p.fill('#name', name); await p.click('form button'); await p.waitForSelector('.me'); all.push(p)
}
const name = p => p.who, last = p => p.msgs.at(-1), has = async (p, q) => (await p.locator(q).count()) > 0, tap = async (p, q, i = 0) => { try { await p.locator(q).nth(i).click({ timeout: 900 }); return true } catch { return false } }
const counted = new Set(); let done = 0, seen = 0, idle = Date.now(), pic = 0
while (done < +want) {
  let did = false
  for (const p of all) {
    const m = last(p), h = m?.hand
    if (h?.over && h.no > seen) { seen = h.no; p.end = m }
    if (!h && p.end && p.end.hand.no === seen && !counted.has(seen)) {
      const h = p.end.hand; counted.add(seen); done++; await wait(4600)
      const m = last(p), sum = m.players.reduce((a, x) => a + x.chips, 0) + m.in.length, st = m.players.reduce((a, x) => a + x.stacks, 0); n[h.over.showdown ? 'showdown' : 'folds']++; if (h.over.pots.length > 1) n.side++
      if (sum !== st * 300) { n.bad++; console.log('CHIPS', sum, st * 300) }
      for (const q of all) { const mine = last(q).players.find(x => x.id === last(q).me).chips, on = (await has(q, '.purse .n')) ? +(await q.locator('.purse .n').innerText()) : 0, others = await q.locator('.own').evaluateAll(l => l.map(e => +(e.querySelector('.n')?.textContent ?? 0))), real = last(q).players.filter(x => x.id !== last(q).me).map(x => x.chips); if (on !== mine || others.slice().sort() + '' !== real.slice().sort() + '') { n.bad++; console.log('SCREEN', q.who, on, mine, others, real); await q.screenshot({ path: `/tmp/try/bad-${n.bad}.png` }) } }
      if (shots && pic < 12) for (const [i, q] of all.entries()) await q.screenshot({ path: `${shots}-${pic}-${i}.png` }); pic++
      console.log(`hand ${h.no}: ${h.over.showdown ? 'shown' : 'folded'}, pot ${Object.values(h.over.gain).reduce((a, c) => a + c, 0)}, ${m.players.map(x => x.chips).join(' ')}`)
    }
    const on = q => `.bar:not(.wait) .keys ${q}:enabled`
    if (await has(p, on('[data-do=stack]'))) { if (await tap(p, on('[data-do=stack]'))) n.refill++; did = true }
    else if (await has(p, on('[data-do=swap]'))) { if (await tap(p, on('[data-do=swap]'))) n.swap++; did = true; await wait(900) }
    else if ((await p.locator('.fan [data-do=mark]').count()) > 2) { if (!(await tap(p, '.fan [data-do=mark]', r(3)))) console.log('could not take a card', name(p)); await wait(450); did = true }
    else if (await has(p, on(':is([data-do=ante],[data-do=pot],[data-do=choose],[data-do=show],[data-do=deal]:not(.no))'))) { await wait(360); did = await tap(p, on(':is([data-do=ante],[data-do=pot],[data-do=choose],[data-do=show],[data-do=deal]:not(.no))')) }
    else if (await has(p, on(':is([data-do=check],[data-do=call],[data-do=raise])'))) {
      await wait(380); const x = r(100)
      if (x < 10 && (await has(p, on('[data-do=fold]')))) await tap(p, on('[data-do=fold]'))
      else if (x < 14 && (await has(p, on('[data-do=push]')))) { await tap(p, on('[data-do=push]')); n.allin++; await wait(450); await tap(p, on('.go')) }
      else if (x < 45) { for (let i = 0; i < 1 + r(4); i++) await tap(p, '.slot.loose', r(3)); if (r(4) === 0) await tap(p, '.pend button'); await wait(450); if (await has(p, on('[data-do=raise]'))) n.raise++; await tap(p, on('.go')) }
      else { if (r(3) === 0) await tap(p, '.touch'); await tap(p, on('.go')) }
      did = true
    }
  }
  if (did) idle = Date.now(); else await wait(70)
  if (Date.now() - idle > 45000) { n.bad++; console.log('STUCK'); for (const [i, q] of all.entries()) { console.log(q.who, (await q.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 220)); await q.screenshot({ path: `/tmp/try/stuck-${i}.png` }) } break }
}
console.log(done, 'hands', JSON.stringify(n)); await b.close(); process.exit(n.bad || n.leaks || n.errors ? 1 : 0)
